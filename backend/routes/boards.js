import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import mongoose from 'mongoose'
import Board from '../models/Board.js'
import { authenticate } from '../middleware/auth.js'
import { getMembership, hasWriteAccess } from '../middleware/workspaceAccess.js'

const router = Router()
const editableCardFields = ['title', 'description', 'priority', 'category', 'dueDate', 'assignees', 'labels', 'checklist']

function serializeBoard(board) {
  const { _id, __v, ...result } = board.toObject()
  return { ...result, id: _id.toString() }
}

async function authorizeBoard(request, response, write = false) {
  const board = await Board.findById(request.params.boardId)
  if (!board || board.archived) {
    response.status(404).json({ error: 'Board not found.' })
    return null
  }
  const { role } = await getMembership(board.workspaceId, request.user.id)
  if (!role) {
    response.status(404).json({ error: 'Board not found.' })
    return null
  }
  if (write && !hasWriteAccess(role)) {
    response.status(403).json({ error: 'Your workspace role is read-only.' })
    return null
  }
  request.workspaceRole = role
  return board
}

async function mutateBoard(request, mutate) {
  const boardId = request.params.boardId
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const board = await Board.findById(boardId)
    if (!board || (board.archived && !request.allowArchivedBoard)) return { error: 'Board not found.', status: 404 }
    const { role } = await getMembership(board.workspaceId, request.user.id)
    if (!role) return { error: 'Board not found.', status: 404 }
    if (!hasWriteAccess(role)) return { error: 'Your workspace role is read-only.', status: 403 }
    const result = mutate(board)
    if (result?.error) return result
    try {
      board.revision += 1
      await board.save()
      const payload = serializeBoard(board)
      request.app.get('io').to(`board:${board.id}`).emit('board:update', payload)
      return { payload, result }
    } catch (error) {
      if (error instanceof mongoose.Error.VersionError) {
        await new Promise((resolve) => setTimeout(resolve, Math.min(150, 5 + attempt * 5) + Math.random() * 25))
        continue
      }
      throw error
    }
  }
  return { error: 'The board changed repeatedly. Please retry your update.', status: 409 }
}

function addActivity(board, request, action, card, snapshot = null) {
  board.activity.unshift({
    userId: request.user.id,
    userName: request.user.name,
    action,
    cardId: card?.id || '',
    cardTitle: card?.title || '',
    revision: board.revision + 1,
    snapshot,
  })
  board.activity = board.activity.slice(0, 200)
}

router.use(authenticate)

router.get('/workspace/:workspaceId', async (request, response) => {
  const { role } = await getMembership(request.params.workspaceId, request.user.id)
  if (!role) return response.status(404).json({ error: 'Workspace not found.' })
  const archived = request.query.archived === 'true'
  const boards = await Board.find({ workspaceId: request.params.workspaceId, archived }).select('_id title revision updatedAt archived')
  response.json(boards.map(({ id, title, revision, updatedAt, archived: isArchived }) => ({ id, title, revision, updatedAt, archived: isArchived })))
})

router.post('/workspace/:workspaceId', async (request, response) => {
  const { role } = await getMembership(request.params.workspaceId, request.user.id)
  if (!role) return response.status(404).json({ error: 'Workspace not found.' })
  if (role === 'Viewer') return response.status(403).json({ error: 'Your workspace role is read-only.' })
  const title = typeof request.body?.title === 'string' ? request.body.title.trim() : ''
  if (!title || title.length > 120) return response.status(400).json({ error: 'Board name is required (120 characters max).' })
  const board = await Board.create({
    workspaceId: request.params.workspaceId,
    title,
    lists: [
      { id: 'todo', title: 'To do', position: 0 },
      { id: 'progress', title: 'In progress', position: 1 },
      { id: 'review', title: 'In review', position: 2 },
      { id: 'done', title: 'Done', position: 3 },
    ],
  })
  response.status(201).json(serializeBoard(board))
})

router.get('/:boardId', async (request, response) => {
  const board = await authorizeBoard(request, response)
  if (board) response.json(serializeBoard(board))
})

router.patch('/:boardId', async (request, response) => {
  const board = await authorizeBoard(request, response, true)
  if (!board) return
  const title = typeof request.body?.title === 'string' ? request.body.title.trim() : ''
  if (!title || title.length > 120) return response.status(400).json({ error: 'Board name is required (120 characters max).' })
  const result = await mutateBoard(request, (current) => {
    current.title = title
    addActivity(current, request, 'renamed board')
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.json(result.payload)
})

router.delete('/:boardId', async (request, response) => {
  const board = await authorizeBoard(request, response, true)
  if (!board) return
  if (request.workspaceRole !== 'Owner' && request.workspaceRole !== 'Admin') {
    return response.status(403).json({ error: 'Only workspace owners and admins can delete boards.' })
  }
  const result = await mutateBoard(request, (current) => {
    current.archived = true
    addActivity(current, request, 'archived board')
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.status(204).end()
})

router.patch('/:boardId/archive', async (request, response) => {
  const board = await Board.findById(request.params.boardId)
  if (!board) return response.status(404).json({ error: 'Board not found.' })
  const { role } = await getMembership(board.workspaceId, request.user.id)
  if (!role) return response.status(404).json({ error: 'Board not found.' })
  if (role !== 'Owner' && role !== 'Admin') return response.status(403).json({ error: 'Only workspace owners and admins can restore boards.' })
  request.allowArchivedBoard = true
  const archived = request.body?.archived !== false
  const result = await mutateBoard(request, (current) => {
    current.archived = archived
    addActivity(current, request, archived ? 'archived board' : 'restored board')
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.json(result.payload)
})

router.post('/:boardId/lists', async (request, response) => {
  const board = await authorizeBoard(request, response, true)
  if (!board) return
  const title = typeof request.body?.title === 'string' ? request.body.title.trim() : ''
  if (!title || title.length > 80) return response.status(400).json({ error: 'List name is required (80 characters max).' })
  const result = await mutateBoard(request, (current) => {
    current.lists.push({ id: randomUUID(), title, position: current.lists.length })
    addActivity(current, request, 'created a list')
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.status(201).json(result.payload)
})

router.patch('/:boardId/lists/:listId', async (request, response) => {
  const board = await authorizeBoard(request, response, true)
  if (!board) return
  const result = await mutateBoard(request, (current) => {
    const list = current.lists.find((item) => item.id === request.params.listId)
    if (!list) return { error: 'List not found.', status: 404 }
    if (typeof request.body?.title === 'string' && request.body.title.trim()) list.title = request.body.title.trim().slice(0, 80)
    if (typeof request.body?.archived === 'boolean') list.archived = request.body.archived
    if (Number.isInteger(request.body?.position)) {
      const activeLists = current.lists.filter((item) => !item.archived && item.id !== list.id).sort((a, b) => a.position - b.position)
      activeLists.splice(Math.max(0, Math.min(request.body.position, activeLists.length)), 0, list)
      activeLists.forEach((item, index) => { item.position = index })
    }
    addActivity(current, request, list.archived ? 'archived a list' : 'updated a list')
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.json(result.payload)
})

router.post('/:boardId/cards', async (request, response) => {
  const board = await authorizeBoard(request, response, true)
  if (!board) return
  const title = typeof request.body?.title === 'string' ? request.body.title.trim() : ''
  if (!title || title.length > 160) return response.status(400).json({ error: 'Card title is required (160 characters max).' })
  const result = await mutateBoard(request, (current) => {
    if (typeof request.body.id === 'string' && current.cards.some((item) => item.id === request.body.id)) {
      return { alreadyCreated: true }
    }
    const status = current.lists.find((list) => list.id === request.body.status && !list.archived)?.id || current.lists.find((list) => !list.archived)?.id
    if (!status) return { error: 'Create a list before adding a card.', status: 400 }
    const card = {
      id: typeof request.body.id === 'string' ? request.body.id : randomUUID(),
      title,
      description: typeof request.body.description === 'string' ? request.body.description.slice(0, 5000) : '',
      status,
      priority: ['low', 'medium', 'high'].includes(request.body.priority) ? request.body.priority : 'medium',
      category: typeof request.body.category === 'string' ? request.body.category.slice(0, 50) : 'General',
      dueDate: typeof request.body.dueDate === 'string' ? request.body.dueDate.slice(0, 10) : '',
      assignees: Array.isArray(request.body.assignees) ? request.body.assignees.filter((item) => typeof item === 'string').slice(0, 20) : [],
      labels: Array.isArray(request.body.labels) ? request.body.labels.filter((item) => typeof item === 'string').slice(0, 20) : [],
      checklist: Array.isArray(request.body.checklist) ? request.body.checklist
        .filter((item) => item && typeof item === 'object' && !Array.isArray(item)).slice(0, 100).map((item) => ({
        id: typeof item.id === 'string' ? item.id : randomUUID(),
        text: typeof item.text === 'string' ? item.text.slice(0, 240) : '',
        done: item.done === true,
      })) : [],
      comments: [],
      position: current.cards.filter((item) => item.status === status && !item.archived).length,
      updatedBy: request.user.name,
      modifiedRevision: current.revision + 1,
    }
    current.cards.push(card)
    addActivity(current, request, 'created', card, { created: true })
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.status(201).json(result.payload)
})

router.patch('/:boardId/cards/:cardId', async (request, response) => {
  const board = await authorizeBoard(request, response, true)
  if (!board) return
  if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
    return response.status(400).json({ error: 'Provide fields to update.' })
  }
  const result = await mutateBoard(request, (current) => {
    const card = current.cards.find((item) => item.id === request.params.cardId)
    if (!card) return { error: 'Card not found.', status: 404 }
    if (Number.isInteger(request.body.baseRevision)
      && request.body.baseRevision < (card.modifiedRevision || 0)) {
      return { error: 'Someone else edited this card while you were working. Review the latest version and try again.', status: 409 }
    }
    const keys = Object.keys(request.body).filter((key) => editableCardFields.includes(key))
    if (keys.length === 0) return { error: 'Provide at least one editable card field.', status: 400 }
    const snapshot = card.toObject()
    for (const key of keys) {
      if (key === 'title' && (typeof request.body[key] !== 'string' || !request.body[key].trim())) {
        return { error: 'Card title cannot be empty.', status: 400 }
      }
      card[key] = request.body[key]
    }
    card.updatedBy = request.user.name
    card.modifiedRevision = current.revision + 1
    addActivity(current, request, keys.includes('assignees') ? 'assigned' : 'edited', card, snapshot)
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.json(result.payload)
})

router.patch('/:boardId/cards/:cardId/move', async (request, response) => {
  const board = await authorizeBoard(request, response, true)
  if (!board) return
  const result = await mutateBoard(request, (current) => {
    const card = current.cards.find((item) => item.id === request.params.cardId && !item.archived)
    const listId = request.body?.status
    const list = current.lists.find((item) => item.id === listId && !item.archived)
    if (!card) return { error: 'Card not found.', status: 404 }
    if (!list) return { error: 'List not found.', status: 404 }
    const snapshot = card.toObject()
    const lane = current.cards
      .filter((item) => item.status === listId && !item.archived && item.id !== card.id)
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
    const position = Number.isInteger(request.body.position)
      ? Math.max(0, Math.min(request.body.position, lane.length))
      : lane.length
    lane.splice(position, 0, card)
    card.status = listId
    lane.forEach((item, index) => { item.position = index })
    card.updatedBy = request.user.name
    card.modifiedRevision = current.revision + 1
    addActivity(current, request, 'moved', card, snapshot)
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.json(result.payload)
})

router.patch('/:boardId/cards/:cardId/archive', async (request, response) => {
  const board = await authorizeBoard(request, response, true)
  if (!board) return
  const archived = request.body?.archived !== false
  const result = await mutateBoard(request, (current) => {
    const card = current.cards.find((item) => item.id === request.params.cardId)
    if (!card) return { error: 'Card not found.', status: 404 }
    const snapshot = card.toObject()
    card.archived = archived
    card.modifiedRevision = current.revision + 1
    addActivity(current, request, archived ? 'archived' : 'restored', card, snapshot)
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.json(result.payload)
})

router.post('/:boardId/cards/:cardId/comments', async (request, response) => {
  const board = await authorizeBoard(request, response, true)
  if (!board) return
  const text = typeof request.body?.text === 'string' ? request.body.text.trim() : ''
  if (!text || text.length > 2000) return response.status(400).json({ error: 'Comment is required (2000 characters max).' })
  const result = await mutateBoard(request, (current) => {
    const card = current.cards.find((item) => item.id === request.params.cardId)
    if (!card) return { error: 'Card not found.', status: 404 }
    const snapshot = card.toObject()
    card.comments.push({ userId: request.user.id, userName: request.user.name, text })
    card.modifiedRevision = current.revision + 1
    addActivity(current, request, 'commented on', card, snapshot)
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.status(201).json(result.payload)
})

router.post('/:boardId/undo', async (request, response) => {
  const board = await authorizeBoard(request, response, true)
  if (!board) return
  const actorId = request.user.id
  const result = await mutateBoard(request, (current) => {
    const actionIndex = current.activity.findIndex((item) => item.userId.equals(actorId))
    const last = current.activity[actionIndex]
    if (!last || !last.cardId || !last.snapshot || last.action === 'undid an action') {
      return { error: 'Your most recent board action is no longer available to undo.', status: 409 }
    }
    const card = current.cards.find((item) => item.id === last.cardId)
    if (!card) return { error: 'The item changed or was removed, so this action cannot be undone.', status: 409 }
    if (current.activity.slice(0, actionIndex).some((item) => item.cardId === card.id && !item.userId.equals(actorId))) {
      return { error: 'Someone else changed this card after your action.', status: 409 }
    }
    if (last.snapshot.created) card.archived = true
    else Object.assign(card, last.snapshot)
    card.modifiedRevision = current.revision + 1
    current.activity.splice(actionIndex, 1)
    addActivity(current, request, 'undid an action', card)
  })
  if (result.error) return response.status(result.status).json({ error: result.error })
  response.json(result.payload)
})

export default router
