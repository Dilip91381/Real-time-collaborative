import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import { mock } from 'node:test'
import { Types } from 'mongoose'
import User from '../models/User.js'
import Workspace from '../models/Workspace.js'
import Board from '../models/Board.js'
import Activity from '../models/Activity.js'
import OfflineOperation from '../models/OfflineOperation.js'
import { requireRole } from '../middleware/auth.js'
import { ConflictError } from '../lib/errors.js'
import { signToken } from '../lib/auth.js'
import { updateCard, moveCard } from '../services/boardService.js'
import { createApp } from '../app.js'

process.env.JWT_SECRET ||= 'test-secret-that-is-long-enough'

test('role permissions enforce the role hierarchy', () => {
  const invoke = (role, required) => {
    let error
    requireRole(required)({ membership: { role } }, {}, (value) => { error = value })
    return error
  }
  assert.equal(invoke('Viewer', 'Member')?.status, 403)
  assert.equal(invoke('Member', 'Member'), undefined)
  assert.equal(invoke('Admin', 'Member'), undefined)
  assert.equal(invoke('Owner', 'Admin'), undefined)
  assert.equal(invoke('Viewer', 'Viewer'), undefined)
})

test('concurrent card edits allow exactly one optimistic update', async () => {
  const state = makeBoard()
  const findOneAndUpdate = mock.method(Board, 'findOneAndUpdate', async (filter, update) => {
    if (filter.revision !== state.revision || filter['cards.revision'] !== 1) return null
    state.revision += 1
    state.cards[0] = { ...state.cards[0], ...update.$set['cards.$[card]'] }
    return state
  })
  const activity = mock.method(Activity, 'create', async () => ({}))
  try {
    const calls = [
      updateCard({ board: state, workspace: workspace(), actor: actor(), cardId: 'card-1', input: { title: 'First', expectedRevision: 1 }, expectedRevision: 1 }),
      updateCard({ board: state, workspace: workspace(), actor: actor(), cardId: 'card-1', input: { title: 'Second', expectedRevision: 1 }, expectedRevision: 1 }),
    ]
    const results = await Promise.allSettled(calls)
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
    assert.equal(results.filter((result) => result.status === 'rejected' && result.reason instanceof ConflictError).length, 1)
  } finally {
    findOneAndUpdate.mock.restore()
    activity.mock.restore()
  }
})

test('concurrent card moves allow exactly one deterministic reorder', async () => {
  const state = makeBoard()
  state.cards.push({ ...state.cards[0], id: 'card-2', position: 1, revision: 1 })
  const findOneAndUpdate = mock.method(Board, 'findOneAndUpdate', async (filter, update) => {
    if (filter.revision !== state.revision || filter['cards.revision'] !== 1) return null
    state.revision += 1
    state.cards = update.$set.cards
    return state
  })
  const activity = mock.method(Activity, 'create', async () => ({}))
  try {
    const results = await Promise.allSettled([
      moveCard({ board: state, actor: actor(), cardId: 'card-1', status: 'done', index: 0, expectedRevision: 1 }),
      moveCard({ board: state, actor: actor(), cardId: 'card-2', status: 'done', index: 0, expectedRevision: 1 }),
    ])
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
    assert.equal(results.filter((result) => result.status === 'rejected' && result.reason instanceof ConflictError).length, 1)
    const done = state.cards.filter((card) => card.status === 'done').sort((a, b) => a.position - b.position)
    assert.deepEqual(done.map((card) => card.position), [0])
  } finally {
    findOneAndUpdate.mock.restore()
    activity.mock.restore()
  }
})

test('offline replay is idempotent and records applied operations', async () => {
  const userId = new Types.ObjectId()
  const workspaceId = new Types.ObjectId()
  const boardId = new Types.ObjectId()
  const state = makeBoard()
  state._id = boardId
  state.workspace = workspaceId
  const records = new Map()
  const restores = [
    mock.method(User, 'findById', () => ({ then(resolve) { resolve({ _id: userId, email: 'test@example.com', name: 'Test' }) } })),
    mock.method(Workspace, 'findById', () => ({ then(resolve) { resolve({ _id: workspaceId, members: [{ user: userId, role: 'Member' }] }) } })),
    mock.method(Board, 'findOne', () => ({ then(resolve) { resolve(state) } })),
    mock.method(OfflineOperation, 'findOne', async ({ operationId }) => records.get(operationId) || null),
    mock.method(OfflineOperation, 'create', async (record) => {
      records.set(record.operationId, record)
      return record
    }),
    mock.method(Board, 'findOneAndUpdate', async (filter, update) => {
      if (filter.revision !== state.revision) return null
      state.revision += 1
      state.cards.push(update.$push.cards)
      return state
    }),
    mock.method(Activity, 'create', async () => ({})),
  ]
  const server = http.createServer(createApp())
  await new Promise((resolve) => server.listen(0, resolve))
  try {
    const port = server.address().port
    const operation = {
      operationId: 'offline-1',
      type: 'card.create',
      payload: { workspaceId: String(workspaceId), boardId: String(boardId), expectedRevision: 1, title: 'Offline card', status: 'todo' },
    }
    const options = {
      method: 'POST',
      headers: { authorization: `Bearer ${signToken({ _id: userId, email: 'test@example.com' })}`, 'content-type': 'application/json' },
      body: JSON.stringify({ operations: [operation] }),
    }
    const first = await fetch(`http://127.0.0.1:${port}/api/offline/replay`, options)
    const second = await fetch(`http://127.0.0.1:${port}/api/offline/replay`, options)
    assert.equal(first.status, 200)
    assert.equal(second.status, 200)
    const firstResult = (await first.json()).results[0]
    assert.equal(firstResult.status, 'applied', firstResult.error)
    assert.equal((await second.json()).results[0].status, 'applied')
    assert.equal(records.size, 1)
  } finally {
    await new Promise((resolve) => server.close(resolve))
    restores.forEach((restore) => restore.mock.restore())
  }
})

function makeBoard() {
  return {
    _id: new Types.ObjectId(),
    workspace: new Types.ObjectId(),
    revision: 1,
    lists: [{ id: 'todo', title: 'Todo', position: 0 }, { id: 'done', title: 'Done', position: 1 }],
    cards: [{ id: 'card-1', title: 'Card', status: 'todo', position: 0, revision: 1, comments: [], checklist: [], assignees: [] }],
  }
}

function workspace() {
  return { members: [{ user: actor(), role: 'Member' }] }
}

function actor() {
  return new Types.ObjectId()
}
