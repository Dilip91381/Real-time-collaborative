import { randomUUID } from 'node:crypto'
import Board from '../models/Board.js'
import Activity from '../models/Activity.js'
import Workspace from '../models/Workspace.js'
import { ConflictError, HttpError } from '../lib/errors.js'

const cardFields = ['title', 'description', 'status', 'priority', 'labels', 'dueDate', 'assignees', 'checklist']

function plain(value) {
  return value?.toObject ? value.toObject() : structuredClone(value)
}

function cardById(board, id) {
  const card = board.cards.find((item) => item.id === id)
  if (!card) throw new HttpError(404, 'Card not found.')
  return card
}

function listById(board, id) {
  const list = board.lists.find((item) => item.id === id)
  if (!list) throw new HttpError(404, 'List not found.')
  return list
}

function ensureRevision(board, expectedRevision) {
  if (!Number.isInteger(expectedRevision)) throw new HttpError(400, 'expectedRevision is required.')
  if (board.revision !== expectedRevision) {
    throw new ConflictError('The board changed. Refresh and retry.', {
      expectedRevision,
      currentRevision: board.revision,
    })
  }
}

async function assertAssignees(workspace, assignees) {
  if (!Array.isArray(assignees)) return
  const members = new Set(workspace.members.map((member) => String(member.user)))
  if (assignees.some((id) => !members.has(String(id)))) {
    throw new HttpError(400, 'Every assignee must be a workspace member.')
  }
}

async function saveBoard(board, expectedRevision, update, activity, arrayFilters) {
  const saved = await Board.findOneAndUpdate(
    { _id: board._id, workspace: board.workspace, revision: expectedRevision },
    update,
    { new: true, runValidators: true, ...(arrayFilters ? { arrayFilters } : {}) },
  )
  if (!saved) {
    throw new ConflictError('The board changed. Refresh and retry.', {
      expectedRevision,
      currentRevision: (await Board.findById(board._id))?.revision,
    })
  }
  await Activity.create({
    workspace: board.workspace,
    board: board._id,
    actor: activity.actor,
    action: activity.action,
    entityType: activity.entityType,
    entityId: activity.entityId,
    before: activity.before,
    after: activity.after,
    beforeRevision: activity.beforeRevision,
    afterRevision: activity.afterRevision,
  })
  return saved
}

export async function createBoard({ workspace, actor, title }) {
  if (!title?.trim()) throw new HttpError(400, 'A board title is required.')
  const board = await Board.create({ workspace: workspace._id, title: title.trim() })
  await Activity.create({
    workspace: workspace._id,
    board: board._id,
    actor,
    action: 'board.create',
    entityType: 'board',
    entityId: String(board._id),
    after: { title: board.title },
    afterRevision: board.revision,
  })
  return board
}

export async function updateBoard({ board, actor, title, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  if (!title?.trim()) throw new HttpError(400, 'A board title is required.')
  const before = { title: board.title }
  const after = { title: title.trim() }
  return saveBoard(board, expectedRevision, {
    $set: { title: after.title },
    $inc: { revision: 1 },
  }, {
    actor,
    action: 'board.update',
    entityType: 'board',
    entityId: String(board._id),
    before,
    after,
    beforeRevision: expectedRevision,
    afterRevision: expectedRevision + 1,
  })
}

export async function createList({ board, actor, title, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  if (!title?.trim()) throw new HttpError(400, 'A list title is required.')
  const list = { id: randomUUID(), title: title.trim(), position: board.lists.length, archived: false }
  return saveBoard(board, expectedRevision, {
    $push: { lists: list },
    $inc: { revision: 1 },
  }, {
    actor,
    action: 'list.create',
    entityType: 'list',
    entityId: list.id,
    after: plain(list),
    afterRevision: expectedRevision + 1,
  })
}

export async function updateList({ board, actor, listId, title, archived, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  const current = plain(listById(board, listId))
  const update = {}
  if (title !== undefined) {
    if (!title.trim()) throw new HttpError(400, 'A list title is required.')
    update.title = title.trim()
  }
  if (archived !== undefined) update.archived = Boolean(archived)
  const after = { ...current, ...update }
  return saveBoard(board, expectedRevision, {
    $set: { 'lists.$[item]': after },
    $inc: { revision: 1 },
  }, {
    actor,
    action: archived === undefined ? 'list.update' : archived ? 'list.archive' : 'list.restore',
    entityType: 'list',
    entityId: listId,
    before: current,
    after,
    beforeRevision: expectedRevision,
    afterRevision: expectedRevision + 1,
  }, [{ 'item.id': listId }])
}

export async function deleteList({ board, actor, listId, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  const current = plain(listById(board, listId))
  if (board.cards.some((card) => card.status === listId && !card.archived)) {
    throw new HttpError(400, 'Move or archive cards before deleting this list.')
  }
  return saveBoard(board, expectedRevision, {
    $pull: { lists: { id: listId } },
    $inc: { revision: 1 },
  }, {
    actor,
    action: 'list.delete',
    entityType: 'list',
    entityId: listId,
    before: current,
    beforeRevision: expectedRevision,
    afterRevision: expectedRevision + 1,
  })
}

export async function createCard({ board, workspace, actor, input, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  if (!input.title?.trim()) throw new HttpError(400, 'A card title is required.')
  if (!board.lists.some((list) => list.id === input.status && !list.archived)) {
    throw new HttpError(400, 'The card status must identify an active list.')
  }
  await assertAssignees(workspace, input.assignees || [])
  const position = board.cards.filter((card) => card.status === input.status && !card.archived).length
  const card = {
    id: randomUUID(),
    title: input.title.trim(),
    description: input.description || '',
    status: input.status,
    priority: ['low', 'medium', 'high'].includes(input.priority) ? input.priority : 'medium',
    labels: Array.isArray(input.labels) ? input.labels : [],
    dueDate: input.dueDate || '',
    assignees: input.assignees || [],
    position,
    comments: [],
    checklist: Array.isArray(input.checklist) ? input.checklist : [],
    archived: false,
    revision: 1,
  }
  return saveBoard(board, expectedRevision, {
    $push: { cards: card },
    $inc: { revision: 1 },
  }, {
    actor,
    action: 'card.create',
    entityType: 'card',
    entityId: card.id,
    after: plain(card),
    afterRevision: 1,
  })
}

export async function updateCard({ board, workspace, actor, cardId, input, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  const current = plain(cardById(board, cardId))
  if (input.expectedRevision !== undefined && input.expectedRevision !== current.revision) {
    throw new ConflictError('The card changed. Refresh and retry.', {
      expectedRevision: input.expectedRevision,
      currentRevision: current.revision,
    })
  }
  if (input.status && !board.lists.some((list) => list.id === input.status && !list.archived)) {
    throw new HttpError(400, 'The card status must identify an active list.')
  }
  if (input.assignees) await assertAssignees(workspace, input.assignees)
  const updates = {}
  for (const field of cardFields) {
    if (input[field] !== undefined) updates[field] = input[field]
  }
  if (updates.title !== undefined && !updates.title.trim()) throw new HttpError(400, 'A card title is required.')
  const after = { ...current, ...updates, revision: current.revision + 1 }
  const saved = await Board.findOneAndUpdate(
    { _id: board._id, workspace: board.workspace, revision: expectedRevision, 'cards.id': cardId, 'cards.revision': current.revision },
    { $set: { 'cards.$[card]': after }, $inc: { revision: 1 } },
    { new: true, runValidators: true, arrayFilters: [{ 'card.id': cardId }] },
  )
  if (!saved) throw new ConflictError('The card changed. Refresh and retry.', { currentRevision: current.revision })
  await Activity.create({
    workspace: board.workspace,
    board: board._id,
    actor,
    action: 'card.update',
    entityType: 'card',
    entityId: cardId,
    before: current,
    after,
    beforeRevision: current.revision,
    afterRevision: after.revision,
  })
  return saved
}

export async function moveCard({ board, actor, cardId, status, index, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  const current = plain(cardById(board, cardId))
  if (!board.lists.some((list) => list.id === status && !list.archived)) {
    throw new HttpError(400, 'The destination list does not exist.')
  }
  const cards = board.cards.map(plain)
  const moving = cards.find((card) => card.id === cardId)
  const remaining = cards.filter((card) => card.id !== cardId)
  const destination = remaining.filter((card) => card.status === status && !card.archived)
    .sort((a, b) => a.position - b.position)
  const safeIndex = Math.max(0, Math.min(Number(index) || 0, destination.length))
  destination.splice(safeIndex, 0, { ...moving, status, revision: moving.revision + 1 })
  const reordered = remaining.filter((card) => card.status !== status)
  for (const [position, card] of destination.entries()) card.position = position
  for (const list of board.lists) {
    const items = list.id === status ? destination : reordered.filter((card) => card.status === list.id)
    items.sort((a, b) => a.position - b.position).forEach((card, position) => { card.position = position })
  }
  const after = destination[safeIndex]
  const allCards = [...reordered, ...destination]
  const saved = await Board.findOneAndUpdate(
    { _id: board._id, workspace: board.workspace, revision: expectedRevision, 'cards.id': cardId, 'cards.revision': current.revision },
    { $set: { cards: allCards }, $inc: { revision: 1 } },
    { new: true, runValidators: true },
  )
  if (!saved) throw new ConflictError('The card changed. Refresh and retry.', { currentRevision: current.revision })
  await Activity.create({
    workspace: board.workspace,
    board: board._id,
    actor,
    action: 'card.move',
    entityType: 'card',
    entityId: cardId,
    before: current,
    after,
    beforeRevision: current.revision,
    afterRevision: after.revision,
  })
  return saved
}

export async function setCardArchived({ board, actor, cardId, archived, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  const current = plain(cardById(board, cardId))
  const after = { ...current, archived: Boolean(archived), revision: current.revision + 1 }
  const saved = await Board.findOneAndUpdate(
    { _id: board._id, workspace: board.workspace, revision: expectedRevision, 'cards.id': cardId, 'cards.revision': current.revision },
    { $set: { 'cards.$[card]': after }, $inc: { revision: 1 } },
    { new: true, runValidators: true, arrayFilters: [{ 'card.id': cardId }] },
  )
  if (!saved) throw new ConflictError('The card changed. Refresh and retry.')
  await Activity.create({
    workspace: board.workspace,
    board: board._id,
    actor,
    action: archived ? 'card.archive' : 'card.restore',
    entityType: 'card',
    entityId: cardId,
    before: current,
    after,
    beforeRevision: current.revision,
    afterRevision: after.revision,
  })
  return saved
}

export async function deleteCard({ board, actor, cardId, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  const current = plain(cardById(board, cardId))
  const saved = await Board.findOneAndUpdate(
    { _id: board._id, workspace: board.workspace, revision: expectedRevision, 'cards.id': cardId, 'cards.revision': current.revision },
    { $pull: { cards: { id: cardId } }, $inc: { revision: 1 } },
    { new: true, runValidators: true },
  )
  if (!saved) throw new ConflictError('The card changed. Refresh and retry.')
  await Activity.create({
    workspace: board.workspace,
    board: board._id,
    actor,
    action: 'card.delete',
    entityType: 'card',
    entityId: cardId,
    before: current,
    beforeRevision: current.revision,
    afterRevision: expectedRevision + 1,
  })
  return saved
}

export async function addComment({ board, actor, cardId, body, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  if (!body?.trim()) throw new HttpError(400, 'A comment is required.')
  const current = plain(cardById(board, cardId))
  const comment = { id: randomUUID(), author: actor, body: body.trim(), createdAt: new Date() }
  const after = { ...current, comments: [...current.comments, comment], revision: current.revision + 1 }
  const saved = await Board.findOneAndUpdate(
    { _id: board._id, workspace: board.workspace, revision: expectedRevision, 'cards.id': cardId, 'cards.revision': current.revision },
    { $set: { 'cards.$[card]': after }, $inc: { revision: 1 } },
    { new: true, runValidators: true, arrayFilters: [{ 'card.id': cardId }] },
  )
  if (!saved) throw new ConflictError('The card changed. Refresh and retry.')
  await Activity.create({
    workspace: board.workspace, board: board._id, actor,
    action: 'comment.create', entityType: 'card', entityId: cardId,
    before: current, after, beforeRevision: current.revision, afterRevision: after.revision,
  })
  return saved
}

export async function updateChecklist({ board, actor, cardId, checklist, expectedRevision }) {
  ensureRevision(board, expectedRevision)
  if (!Array.isArray(checklist)) throw new HttpError(400, 'Checklist must be an array.')
  const current = plain(cardById(board, cardId))
  const after = { ...current, checklist, revision: current.revision + 1 }
  const saved = await Board.findOneAndUpdate(
    { _id: board._id, workspace: board.workspace, revision: expectedRevision, 'cards.id': cardId, 'cards.revision': current.revision },
    { $set: { 'cards.$[card]': after }, $inc: { revision: 1 } },
    { new: true, runValidators: true, arrayFilters: [{ 'card.id': cardId }] },
  )
  if (!saved) throw new ConflictError('The card changed. Refresh and retry.')
  await Activity.create({
    workspace: board.workspace, board: board._id, actor,
    action: 'checklist.update', entityType: 'card', entityId: cardId,
    before: current, after, beforeRevision: current.revision, afterRevision: after.revision,
  })
  return saved
}

export async function undoActivity({ activityId, actor, board }) {
  const activity = await Activity.findOne({ _id: activityId, board: board._id, actor })
  if (!activity || activity.undoneAt) throw new HttpError(404, 'Undoable activity not found.')
  if (activity.entityType === 'card') {
    const existing = board.cards.find((card) => card.id === activity.entityId)
    if (activity.action === 'card.delete') {
      if (board.revision !== activity.afterRevision) throw new ConflictError('The item changed after this action.')
      const restored = { ...activity.before, revision: (activity.before.revision || 0) + 1 }
      const saved = await Board.findOneAndUpdate(
        { _id: board._id, revision: board.revision },
        { $push: { cards: restored }, $inc: { revision: 1 } },
        { new: true, runValidators: true },
      )
      if (!saved) throw new ConflictError('The item changed. Refresh and retry.')
      await activity.updateOne({ undoneAt: new Date() })
      return saved
    }
    const current = plain(existing || cardById(board, activity.entityId))
    if (current.revision !== activity.afterRevision) throw new ConflictError('The item changed after this action.')
    const restored = { ...activity.before, revision: current.revision + 1 }
    const saved = await Board.findOneAndUpdate(
      { _id: board._id, revision: board.revision, 'cards.id': activity.entityId, 'cards.revision': current.revision },
      { $set: { 'cards.$[card]': restored }, $inc: { revision: 1 } },
      { new: true, runValidators: true, arrayFilters: [{ 'card.id': activity.entityId }] },
    )
    if (!saved) throw new ConflictError('The item changed. Refresh and retry.')
    await activity.updateOne({ undoneAt: new Date() })
    return saved
  }
  if (board.revision !== activity.afterRevision) throw new ConflictError('The item changed after this action.')
  if (activity.action === 'list.delete') {
    const saved = await Board.findOneAndUpdate(
      { _id: board._id, revision: board.revision },
      { $push: { lists: activity.before }, $inc: { revision: 1 } },
      { new: true, runValidators: true },
    )
    if (!saved) throw new ConflictError('The item changed. Refresh and retry.')
    await activity.updateOne({ undoneAt: new Date() })
    return saved
  }
  const update = activity.entityType === 'board'
    ? { $set: { title: activity.before.title }, $inc: { revision: 1 } }
    : { $set: { 'lists.$[item]': activity.before }, $inc: { revision: 1 } }
  const saved = await Board.findOneAndUpdate(
    { _id: board._id, revision: board.revision },
    update,
    { new: true, runValidators: true, arrayFilters: activity.entityType === 'list' ? [{ 'item.id': activity.entityId }] : undefined },
  )
  if (!saved) throw new ConflictError('The item changed. Refresh and retry.')
  await activity.updateOne({ undoneAt: new Date() })
  return saved
}

export async function getActivities(board, entityType, entityId) {
  const filter = { board: board._id }
  if (entityType) filter.entityType = entityType
  if (entityId) filter.entityId = entityId
  return Activity.find(filter).sort({ createdAt: -1 }).limit(200).lean()
}

export async function requireWorkspace(workspaceId) {
  const workspace = await Workspace.findById(workspaceId)
  if (!workspace) throw new HttpError(404, 'Workspace not found.')
  return workspace
}
