import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import supertest from 'supertest'
import app from '../app.js'

process.env.JWT_SECRET = 'local-load-test-secret-with-sufficient-length'
const userCount = 50
const api = supertest(app)
let mongo

async function main() {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } })
  await mongoose.connect(mongo.getUri())
  const start = Date.now()
  const ownerResponse = await api.post('/api/auth/register').send({
    name: 'Load Test Owner',
    email: `load-owner-${randomUUID()}@example.test`,
    password: 'a-secure-load-test-password',
    workspaceName: 'Concurrent load test',
  })
  assert.equal(ownerResponse.status, 201, ownerResponse.body.error)
  const owner = ownerResponse.body
  const workspaceId = owner.workspaces[0].id
  const boardId = owner.boards[0].id

  const users = await Promise.all(Array.from({ length: userCount }, async (_, index) => {
    const account = await api.post('/api/auth/register').send({
      name: `Load User ${index + 1}`,
      email: `load-${randomUUID()}@example.test`,
      password: 'a-secure-load-test-password',
    })
    assert.equal(account.status, 201, account.body.error)
    return account.body
  }))

  const invitations = []
  for (const user of users) {
    const invite = await api.post(`/api/workspaces/${workspaceId}/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: user.user.email, role: 'Member' })
    assert.equal(invite.status, 201, invite.body.error)
    invitations.push(new URL(invite.body.inviteUrl).searchParams.get('invite'))
  }

  await Promise.all(users.map(async (user, index) => {
    const token = invitations[index]
    const accepted = await api.post(`/api/workspaces/invitations/${token}/accept`)
      .set('Authorization', `Bearer ${user.token}`)
    assert.equal(accepted.status, 201, accepted.body.error)
  }))

  const cards = await Promise.all(users.map(async (user, index) => {
    const response = await api.post(`/api/boards/${boardId}/cards`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ id: randomUUID(), title: `Concurrent task ${index + 1}`, status: 'todo' })
    assert.equal(response.status, 201, response.body.error)
    return response.body.cards.find((card) => card.title === `Concurrent task ${index + 1}`).id
  }))

  const moves = await Promise.all(users.map((user, index) => api.patch(`/api/boards/${boardId}/cards/${cards[index]}/move`)
    .set('Authorization', `Bearer ${user.token}`)
    .send({ status: 'progress', position: 0 })))
  assert.ok(moves.every((response) => response.status === 200), moves.filter((response) => response.status !== 200).map((response) => response.body.error).join('; '))

  const snapshots = await Promise.all(users.map((user) => api.get(`/api/boards/${boardId}`)
    .set('Authorization', `Bearer ${user.token}`)))
  const canonical = JSON.stringify(snapshots[0].body)
  assert.ok(snapshots.every((response) => JSON.stringify(response.body) === canonical), 'Connected users received different final board states.')
  const movedCards = snapshots[0].body.cards.filter((card) => cards.includes(card.id) && card.status === 'progress')
  assert.equal(movedCards.length, userCount)
  assert.equal(new Set(movedCards.map((card) => card.position)).size, userCount, 'Card positions were not unique.')

  console.log(`PASS: ${userCount} users made concurrent card changes; all ${userCount} final snapshots match.`)
  console.log(`Completed in ${Date.now() - start}ms using an in-memory MongoDB 7.0.14 instance.`)
}

main()
  .catch((error) => {
    console.error('Load test failed:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await mongoose.disconnect()
    await mongo?.stop()
  })
