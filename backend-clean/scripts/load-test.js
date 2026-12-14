const baseUrl = process.env.API_URL || 'http://127.0.0.1:5000'
const users = Number(process.env.USERS || 50)

const owner = await signup('Load Test Owner', `load-owner-${Date.now()}@example.com`)
const workspace = await requestJson('/api/workspaces', 'POST', owner.token, { name: 'Load Test Workspace' })
const board = await requestJson(`/api/boards/${workspace.workspace._id}`, 'GET', owner.token)
const boardId = board.boards[0]._id
const card = await requestJson(`/api/boards/${workspace.workspace._id}/${boardId}/cards`, 'POST', owner.token, {
  title: 'Concurrent load card',
  status: 'todo',
  expectedRevision: board.boards[0].revision,
})
const cardId = card.board.cards[0].id

const members = [owner]
for (let index = 1; index < users; index += 1) {
  const email = `load-user-${Date.now()}-${index}@example.com`
  const invite = await requestJson(`/api/workspaces/${workspace.workspace._id}/invitations`, 'POST', owner.token, {
    email,
    role: 'Member',
  })
  const member = await signup(`Load User ${index}`, email)
  await requestJson(`/api/workspaces/invitations/${invite.inviteLink.split('/').pop()}/accept`, 'POST', member.token)
  members.push(member)
}

const started = performance.now()
const results = await Promise.all(members.map((member, index) => updateCard(member, index)))
const elapsed = performance.now() - started
const snapshots = await Promise.all(members.map((member) => requestJson(`/api/boards/${workspace.workspace._id}/${boardId}`, 'GET', member.token)))
const canonical = JSON.stringify(snapshots[0].board.cards)
const divergent = snapshots.filter((snapshot) => JSON.stringify(snapshot.board.cards) !== canonical).length
const failures = results.filter((result) => !result.ok)

console.log(JSON.stringify({
  users,
  completed: results.length,
  failures: failures.length,
  divergentSnapshots: divergent,
  elapsedMs: Math.round(elapsed),
  averageMs: Math.round(results.reduce((sum, result) => sum + result.duration, 0) / results.length),
  failureDetails: failures.slice(0, 5),
}, null, 2))

if (failures.length || divergent) process.exitCode = 1

async function signup(name, email) {
  const result = await requestJson('/api/auth/signup', 'POST', undefined, {
    name,
    email,
    password: `load-test-${Date.now()}-${email}`,
  })
  return { token: result.token, email }
}

async function updateCard(member, index) {
  const startedAt = performance.now()
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const current = await requestJson(`/api/boards/${workspace.workspace._id}/${boardId}`, 'GET', member.token)
      const result = await requestJson(`/api/boards/${workspace.workspace._id}/${boardId}/cards/${cardId}`, 'PATCH', member.token, {
        labels: [`load-${index}`],
        cardRevision: current.board.cards.find((item) => item.id === cardId).revision,
        expectedRevision: current.board.revision,
      })
      return { ok: true, duration: performance.now() - startedAt, revision: result.board.revision }
    } catch (error) {
      if (error.status !== 409) return { ok: false, duration: performance.now() - startedAt, error: error.message }
    }
  }
  return { ok: false, duration: performance.now() - startedAt, error: 'Retry limit reached.' }
}

async function requestJson(path, method, token, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload.error || `Request failed (${response.status}).`)
    error.status = response.status
    throw error
  }
  return payload
}
