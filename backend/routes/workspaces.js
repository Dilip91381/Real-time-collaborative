import { createHash, randomBytes } from 'node:crypto'
import { Router } from 'express'
import Board from '../models/Board.js'
import User from '../models/User.js'
import Workspace from '../models/Workspace.js'
import { authenticate } from '../middleware/auth.js'
import { getMembership } from '../middleware/workspaceAccess.js'

const router = Router()
const defaultLists = [
  { id: 'todo', title: 'To do', position: 0 },
  { id: 'progress', title: 'In progress', position: 1 },
  { id: 'review', title: 'In review', position: 2 },
  { id: 'done', title: 'Done', position: 3 },
]

router.use(authenticate)

router.post('/', async (request, response) => {
  const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''
  if (!name || name.length > 100) return response.status(400).json({ error: 'Workspace name is required (100 characters max).' })
  const workspace = await Workspace.create({
    name,
    members: [{ userId: request.user.id, role: 'Owner' }],
  })
  const board = await Board.create({ workspaceId: workspace.id, title: 'Team board', lists: defaultLists })
  response.status(201).json({
    workspace: { id: workspace.id, name: workspace.name, role: 'Owner' },
    board: { id: board.id, title: board.title, workspaceId: workspace.id },
  })
})

router.get('/:workspaceId/members', async (request, response) => {
  const { workspace, role } = await getMembership(request.params.workspaceId, request.user.id)
  if (!workspace || !role) return response.status(404).json({ error: 'Workspace not found.' })
  const users = await User.find({ _id: { $in: workspace.members.map((member) => member.userId) } }).select('_id name email')
  response.json(workspace.members.map((member) => {
    const user = users.find(({ id }) => member.userId.equals(id))
    return { id: user.id, name: user.name, email: user.email, role: member.role }
  }))
})

router.post('/:workspaceId/invitations', async (request, response) => {
  const { workspace, role } = await getMembership(request.params.workspaceId, request.user.id)
  if (!workspace || !role) return response.status(404).json({ error: 'Workspace not found.' })
  if (role !== 'Owner' && role !== 'Admin') return response.status(403).json({ error: 'Only workspace owners and admins can invite members.' })
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const invitedRole = ['Admin', 'Member', 'Viewer'].includes(request.body?.role) ? request.body.role : 'Member'
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response.status(400).json({ error: 'Enter a valid email address.' })
  const token = randomBytes(32).toString('hex')
  workspace.invitations.push({
    tokenHash: createHash('sha256').update(token).digest('hex'),
    email,
    role: invitedRole,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  })
  await workspace.save()
  response.status(201).json({
    inviteUrl: `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/?invite=${token}`,
    expiresAt: workspace.invitations[workspace.invitations.length - 1].expiresAt,
  })
})

router.post('/invitations/:token/accept', async (request, response) => {
  const tokenHash = createHash('sha256').update(request.params.token).digest('hex')
  const workspace = await Workspace.findOne({ 'invitations.tokenHash': tokenHash })
  const invite = workspace?.invitations.find((item) => item.tokenHash === tokenHash)
  if (!workspace || !invite || invite.expiresAt <= new Date()) {
    return response.status(410).json({ error: 'This invitation is invalid or has expired.' })
  }
  if (invite.email && invite.email !== request.user.email) {
    return response.status(403).json({ error: 'Sign in with the email address this invitation was sent to.' })
  }
  const existing = workspace.members.find((member) => member.userId.equals(request.user.id))
  if (existing) {
    await Workspace.updateOne({ _id: workspace.id }, { $pull: { invitations: { tokenHash } } })
    return response.json({ id: workspace.id, name: workspace.name, role: existing.role })
  }
  const joined = await Workspace.findOneAndUpdate({
    _id: workspace.id,
    invitations: { $elemMatch: { tokenHash, expiresAt: { $gt: new Date() }, email: invite.email } },
    'members.userId': { $ne: request.user.id },
  }, {
    $push: { members: { userId: request.user.id, role: invite.role } },
    $pull: { invitations: { tokenHash } },
  }, { new: true })
  if (!joined) return response.status(410).json({ error: 'This invitation has already been used or has expired.' })
  response.status(201).json({ id: workspace.id, name: workspace.name, role: invite.role })
})

router.patch('/:workspaceId/members/:userId', async (request, response) => {
  const { workspace, role } = await getMembership(request.params.workspaceId, request.user.id)
  if (!workspace || !role) return response.status(404).json({ error: 'Workspace not found.' })
  if (role !== 'Owner' && role !== 'Admin') return response.status(403).json({ error: 'Only workspace owners and admins can manage roles.' })
  const member = workspace.members.find((item) => item.userId.toString() === request.params.userId)
  if (!member) return response.status(404).json({ error: 'Member not found.' })
  const nextRole = request.body?.role
  if (!['Admin', 'Member', 'Viewer'].includes(nextRole)) return response.status(400).json({ error: 'Choose Admin, Member, or Viewer.' })
  if (member.role === 'Owner' || (role === 'Admin' && member.role === 'Admin')) {
    return response.status(403).json({ error: 'Only an owner can change an owner or admin role.' })
  }
  member.role = nextRole
  await workspace.save()
  response.json({ id: member.userId.toString(), role: member.role })
})

router.delete('/:workspaceId/members/:userId', async (request, response) => {
  const { workspace, role } = await getMembership(request.params.workspaceId, request.user.id)
  if (!workspace || !role) return response.status(404).json({ error: 'Workspace not found.' })
  if (role !== 'Owner' && role !== 'Admin') return response.status(403).json({ error: 'Only workspace owners and admins can remove members.' })
  const member = workspace.members.find((item) => item.userId.toString() === request.params.userId)
  if (!member) return response.status(404).json({ error: 'Member not found.' })
  if (member.role === 'Owner' || (role === 'Admin' && member.role === 'Admin')) {
    return response.status(403).json({ error: 'Only an owner can remove an owner or admin.' })
  }
  workspace.members = workspace.members.filter((item) => item !== member)
  await workspace.save()
  request.app.get('io').in(`user:${request.params.userId}`).disconnectSockets(true)
  response.status(204).end()
})

export default router
