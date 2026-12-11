const baseUrl = process.env.API_URL || 'http://127.0.0.1:5000'
const users = Number(process.env.USERS || 50)

const started = performance.now()
const requests = await Promise.all(Array.from({ length: users }, (_, index) => runUser(index)))
const failures = requests.filter((result) => !result.ok)
const elapsed = performance.now() - started
const average = requests.reduce((sum, result) => sum + result.duration, 0) / requests.length

console.log(JSON.stringify({
  users,
  completed: requests.length,
  failures: failures.length,
  elapsedMs: Math.round(elapsed),
  averageMs: Math.round(average),
}, null, 2))
if (failures.length) process.exitCode = 1

async function runUser(index) {
  const startedAt = performance.now()
  try {
    const signup = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: `Load User ${index}`,
        email: `load-${Date.now()}-${index}@example.com`,
        password: `load-test-${index}-password`,
      }),
    })
    if (!signup.ok) throw new Error(`signup ${signup.status}`)
    const { token } = await signup.json()
    const workspace = await fetch(`${baseUrl}/api/workspaces`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ name: `Load Workspace ${index}` }),
    })
    if (!workspace.ok) throw new Error(`workspace ${workspace.status}`)
    const { workspace: created } = await workspace.json()
    const boards = await fetch(`${baseUrl}/api/boards/${created._id}`, {
      headers: { authorization: `Bearer ${token}` },
    })
    if (!boards.ok) throw new Error(`boards ${boards.status}`)
    return { ok: true, duration: performance.now() - startedAt }
  } catch (error) {
    return { ok: false, duration: performance.now() - startedAt, error: error.message }
  }
}
