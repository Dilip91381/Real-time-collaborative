import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import supertest from 'supertest'
import app from '../app.js'
import { enqueueOfflineOperation, readOfflineQueue, replayOfflineQueue, writeOfflineQueue } from '../../frontend/src/api/offline.js'

process.env.JWT_SECRET = 'test-secret-with-enough-entropy-for-suite'

const api = supertest(app)
const socketEvents = []
app.set('io', {
  to(room) {
    return { emit: (event, payload) => socketEvents.push({ room, event, payload }) }
  },
  in() {
    return { disconnectSockets() {} }
  },
})
let mongo
let owner
let member
let viewer
let boardId
let workspaceId
let initialCardId

async function register(email, name = 'Test User') {
  const response = await api.post('/api/auth/register').send({
    name,
    email,
    password: 'a-secure-test-password',
    workspaceName: `${name} space`,
  })
  assert.equal(response.status, 201, response.body.error)
  return response.body
}

async function invite(account, email, role) {
  const response = await api.post(`/api/workspaces/${workspaceId}/invitations`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ email, role })
  assert.equal(response.status, 201, response.body.error)
  const invitation = new URL(response.body.inviteUrl).searchParams.get('invite')
  const accepted = await api.post(`/api/workspaces/invitations/${invitation}/accept`)
    .set('Authorization', `Bearer ${account.token}`)
  assert.equal(accepted.status, 201, accepted.body.error)
}

before(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } })
  await mongoose.connect(mongo.getUri())
  owner = await register('owner@example.test', 'Board Owner')
  workspaceId = owner.workspaces[0].id
  boardId = owner.boards[0].id
  const board = await api.get(`/api/boards/${boardId}`).set('Authorization', `Bearer ${owner.token}`)
  initialCardId = board.body.cards[0].id
  member = await register('member@example.test', 'Board Member')
  await invite(member, 'member@example.test', 'Member')
  viewer = await register('viewer@example.test', 'Board Viewer')
  await invite(viewer, 'viewer@example.test', 'Viewer')
}, { timeout: 180_000 })

after(async () => {
  await mongoose.disconnect()
  await mongo?.stop()
})

test('workspace role permissions are enforced for all four roles', async () => {
  const admin = await register('admin@example.test', 'Board Admin')
  await invite(admin, 'admin@example.test', 'Admin')
  for (const [label, account] of [['Owner', owner], ['Admin', admin], ['Member', member]]) {
    const response = await api.patch(`/api/boards/${boardId}/cards/${initialCardId}`)
      .set('Authorization', `Bearer ${account.token}`)
      .send({ category: `${label} changed it` })
    assert.equal(response.status, 200, `${label} should edit board cards`)
  }
  const denied = await api.patch(`/api/boards/${boardId}/cards/${initialCardId}`)
    .set('Authorization', `Bearer ${viewer.token}`)
    .send({ title: 'Forbidden change' })
  assert.equal(denied.status, 403)
  const hidden = await api.get(`/api/boards/${boardId}`)
    .set('Authorization', `Bearer ${(await register('outsider@example.test')).token}`)
  assert.equal(hidden.status, 404)
})

test('workspace chat persists member messages and emits them to the workspace room', async () => {
  socketEvents.length = 0
  const sent = await api.post(`/api/chat/workspaces/${workspaceId}/messages`)
    .set('Authorization', `Bearer ${member.token}`)
    .send({ text: '  Hello, team!  ' })
  assert.equal(sent.status, 201)
  assert.equal(sent.body.text, 'Hello, team!')
  assert.equal(sent.body.userId, member.user.id)

  const history = await api.get(`/api/chat/workspaces/${workspaceId}/messages`)
    .set('Authorization', `Bearer ${owner.token}`)
  assert.equal(history.status, 200)
  assert.equal(history.body.length, 1)
  assert.equal(history.body[0].id, sent.body.id)
  assert.ok(socketEvents.some((item) => item.room === `workspace:${workspaceId}` && item.event === 'chat:message' && item.payload.id === sent.body.id))

  const outsider = await register('chat-outsider@example.test', 'Chat Outsider')
  const denied = await api.get(`/api/chat/workspaces/${workspaceId}/messages`)
    .set('Authorization', `Bearer ${outsider.token}`)
  assert.equal(denied.status, 404)
})

test('workspace chat rejects empty and oversized messages', async () => {
  const empty = await api.post(`/api/chat/workspaces/${workspaceId}/messages`)
    .set('Authorization', `Bearer ${member.token}`)
    .send({ text: '  ' })
  assert.equal(empty.status, 400)

  const oversized = await api.post(`/api/chat/workspaces/${workspaceId}/messages`)
    .set('Authorization', `Bearer ${member.token}`)
    .send({ text: 'x'.repeat(1001) })
  assert.equal(oversized.status, 400)
})

test('simultaneous edits to one card reject the stale writer and keep one canonical state', async () => {
  const snapshot = await api.get(`/api/boards/${boardId}`).set('Authorization', `Bearer ${owner.token}`)
  const baseRevision = snapshot.body.revision
  const edits = await Promise.all([
    api.patch(`/api/boards/${boardId}/cards/${initialCardId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ description: 'Owner edit', baseRevision }),
    api.patch(`/api/boards/${boardId}/cards/${initialCardId}`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ description: 'Member edit', baseRevision }),
  ])
  assert.deepEqual(edits.map((response) => response.status).sort(), [200, 409])
  const [ownerView, memberView] = await Promise.all([
    api.get(`/api/boards/${boardId}`).set('Authorization', `Bearer ${owner.token}`),
    api.get(`/api/boards/${boardId}`).set('Authorization', `Bearer ${member.token}`),
  ])
  assert.deepEqual(ownerView.body, memberView.body)
  assert.ok(['Owner edit', 'Member edit'].includes(ownerView.body.cards.find((card) => card.id === initialCardId).description))
})

test('concurrent moves in one list converge with unique stable positions', async () => {
  const before = await api.get(`/api/boards/${boardId}`).set('Authorization', `Bearer ${owner.token}`)
  const cards = before.body.cards.slice(0, 2)
  const moves = await Promise.all([
    api.patch(`/api/boards/${boardId}/cards/${cards[0].id}/move`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'progress', position: 0 }),
    api.patch(`/api/boards/${boardId}/cards/${cards[1].id}/move`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ status: 'progress', position: 0 }),
  ])
  assert.ok(moves.every((response) => response.status === 200), moves.map((response) => response.body.error).join(', '))
  const [ownerView, memberView] = await Promise.all([
    api.get(`/api/boards/${boardId}`).set('Authorization', `Bearer ${owner.token}`),
    api.get(`/api/boards/${boardId}`).set('Authorization', `Bearer ${member.token}`),
  ])
  assert.deepEqual(ownerView.body, memberView.body)
  const positions = ownerView.body.cards.filter((card) => card.status === 'progress' && !card.archived).map((card) => card.position)
  assert.equal(new Set(positions).size, positions.length)
})

test('a user can undo their most recent card update when nobody else changed that card', async () => {
  const created = await api.post(`/api/boards/${boardId}/cards`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ title: 'Undo test card', status: 'todo' })
  assert.equal(created.status, 201)
  const card = created.body.cards.find((item) => item.title === 'Undo test card')
  const edited = await api.patch(`/api/boards/${boardId}/cards/${card.id}`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ description: 'This will be undone' })
  assert.equal(edited.status, 200)
  const undone = await api.post(`/api/boards/${boardId}/undo`).set('Authorization', `Bearer ${owner.token}`)
  assert.equal(undone.status, 200, undone.body.error)
  assert.equal(undone.body.cards.find((item) => item.id === card.id).description, '')
})

test('an offline edit can be submitted after reconnect without losing another card update', async () => {
  const created = await api.post(`/api/boards/${boardId}/cards`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ title: 'Offline sync target', status: 'todo' })
  assert.equal(created.status, 201, created.body.error)
  const offlineBaseRevision = created.body.revision
  const targetCard = created.body.cards.find((card) => card.title === 'Offline sync target')
  const storage = {
    value: null,
    getItem() { return this.value },
    setItem(_key, value) { this.value = value },
  }
  const operation = {
    kind: 'edit-card',
    method: 'PATCH',
    path: `/api/boards/${boardId}/cards/${targetCard.id}`,
    cardId: targetCard.id,
    body: { description: 'Saved offline and delivered on reconnect', baseRevision: offlineBaseRevision },
  }
  enqueueOfflineOperation(storage, 'offline-test', operation)
  const disconnected = await replayOfflineQueue(
    readOfflineQueue(storage, 'offline-test'),
    async () => { throw new Error('offline') },
  )
  writeOfflineQueue(storage, 'offline-test', disconnected.pending)
  assert.equal(disconnected.pending.length, 1)
  await api.patch(`/api/boards/${boardId}/cards/${initialCardId}`)
    .set('Authorization', `Bearer ${member.token}`)
    .send({ category: 'Changed while disconnected' })
  const reconnected = await replayOfflineQueue(
    readOfflineQueue(storage, 'offline-test'),
    async (pendingOperation) => {
      const { path, body } = pendingOperation
      return api.patch(path).set('Authorization', `Bearer ${owner.token}`).send(body)
    },
  )
  writeOfflineQueue(storage, 'offline-test', reconnected.pending)
  assert.equal(reconnected.pending.length, 0)
  assert.equal(reconnected.error, null)
  const finalBoard = await api.get(`/api/boards/${boardId}`).set('Authorization', `Bearer ${owner.token}`)
  assert.equal(finalBoard.body.cards.find((card) => card.id === targetCard.id).description, 'Saved offline and delivered on reconnect')
})
