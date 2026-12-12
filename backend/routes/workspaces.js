import { Router } from 'express'
import { createHash, randomBytes } from 'node:crypto'
import Workspace from '../models/Workspace.js'
import Invitation from '../models/Invitation.js'
import User from '../models/User.js'
import Board from '../models/Board.js'
import { HttpError, asyncRoute } from '../lib/errors.js'
import { requireAuth, loadWorkspace, requireRole } from '../middleware/auth.js'
import { disconnectWorkspaceMember } from '../lib/realtime.js'

const router = Router()
router.use(requireAuth)

router.get('/', asyncRoute(async (request, response) => {
  const workspaces = await Workspace.find({ 'members.user': request.user._id }).lean()
  response.json({ workspaces })
}))

router.post('/', asyncRoute(async (request, response) => {
  if (!request.body.name?.trim()) throw new HttpError(400, 'A workspace name is required.')
  const workspace = await Workspace.create({
    name: request.body.name.trim(),
    members: [{ user: request.user._id, role: 'Owner' }],
  })
  const board = await Board.create({
    workspace: workspace._id,
    title: 'My board',
    lists: [
      { id: 'todo', title: 'To do', position: 0, archived: false },
      { id: 'progress', title: 'In progress', position: 1, archived: false },
      { id: 'review', title: 'In review', position: 2, archived: false },
      { id: 'done', title: 'Done', position: 3, archived: false },
    ],
  })
  response.status(201).json({ workspace, board })
}))

router.get('/:workspaceId', loadWorkspace, (request, response) => response.json({ workspace: request.workspace }))

router.patch('/:workspaceId', loadWorkspace, requireRole('Owner'), asyncRoute(async (request, response) => {
  if (!request.body.name?.trim()) throw new HttpError(400, 'A workspace name is required.')
  request.workspace.name = request.body.name.trim()
  await request.workspace.save()
  response.json({ workspace: request.workspace })
}))

router.post('/:workspaceId/invitations', loadWorkspace, requireRole('Admin'), asyncRoute(async (request, response) => {
  const { email, role = 'Member' } = request.body
  if (!email || !['Admin', 'Member', 'Viewer'].includes(role)) {
    throw new HttpError(400, 'A valid email and role are required.')
  }
  const normalizedEmail = email.toLowerCase().trim()
  const existingUser = await User.findOne({ email: normalizedEmail })
  if (existingUser && request.workspace.members.some((member) => String(member.user) === String(existingUser._id))) {
    throw new HttpError(409, 'This user is already a workspace member.')
  }
  const token = randomBytes(32).toString('base64url')
  const invitation = await Invitation.create({
    workspace: request.workspace._id,
    email: normalizedEmail,
    role,
    tokenHash: createHash('sha256').update(token).digest('hex'),
    invitedBy: request.user._id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  })
  response.status(201).json({
    invitation: { id: invitation._id, email: invitation.email, role, expiresAt: invitation.expiresAt },
    inviteLink: `/invitations/${token}`,
  })
}))

router.get('/:workspaceId/members', loadWorkspace, requireRole('Admin'), asyncRoute(async (request, response) => {
  const users = await User.find({
    _id: { $in: request.workspace.members.map((member) => member.user) },
  }).select('name email').lean()
  const usersById = new Map(users.map((user) => [String(user._id), user]))
  response.json({
    members: request.workspace.members.map((member) => ({
      id: String(member.user),
      role: member.role,
      name: usersById.get(String(member.user))?.name || 'Unknown user',
      email: usersById.get(String(member.user))?.email || '',
    })),
  })
}))

router.post('/invitations/:token/accept', asyncRoute(async (request, response) => {
  const tokenHash = createHash('sha256').update(request.params.token).digest('hex')
  const invitation = await Invitation.findOne({
    tokenHash,
    acceptedAt: { $exists: false },
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  })
  if (!invitation || invitation.email !== request.user.email) {
    throw new HttpError(404, 'Invitation is invalid or expired.')
  }
  const workspace = await Workspace.findById(invitation.workspace)
  if (!workspace) throw new HttpError(404, 'Workspace not found.')
  if (!workspace.members.some((member) => String(member.user) === String(request.user._id))) {
    workspace.members.push({ user: request.user._id, role: invitation.role })
    await workspace.save()
  }
  invitation.acceptedAt = new Date()
  await invitation.save()
  response.json({ workspace })
}))

router.delete('/:workspaceId/invitations/:invitationId', loadWorkspace, requireRole('Admin'), asyncRoute(async (request, response) => {
  const invitation = await Invitation.findOneAndUpdate(
    { _id: request.params.invitationId, workspace: request.workspace._id, acceptedAt: { $exists: false } },
    { revokedAt: new Date() },
    { new: true },
  )
  if (!invitation) throw new HttpError(404, 'Invitation not found.')
  response.status(204).end()
}))

router.patch('/:workspaceId/members/:userId', loadWorkspace, requireRole('Admin'), asyncRoute(async (request, response) => {
  const role = request.body.role
  if (!['Admin', 'Member', 'Viewer'].includes(role)) throw new HttpError(400, 'Invalid role.')
  const member = request.workspace.members.find((item) => String(item.user) === request.params.userId)
  if (!member) throw new HttpError(404, 'Member not found.')
  if (member.role === 'Owner') throw new HttpError(403, 'The workspace owner cannot be changed.')
  member.role = role
  await request.workspace.save()
  response.json({ member })
}))

router.delete('/:workspaceId/members/:userId', loadWorkspace, requireRole('Admin'), asyncRoute(async (request, response) => {
  if (request.params.userId === String(request.user._id)) throw new HttpError(400, 'The owner cannot remove themselves.')
  const target = request.workspace.members.find((member) => String(member.user) === request.params.userId)
  if (!target) throw new HttpError(404, 'Member not found.')
  if (target.role === 'Owner') throw new HttpError(403, 'The workspace owner cannot be removed.')
  const before = request.workspace.members.length
  request.workspace.members = request.workspace.members.filter((member) => String(member.user) !== request.params.userId)
  if (request.workspace.members.length === before) throw new HttpError(404, 'Member not found.')
  await request.workspace.save()
  disconnectWorkspaceMember(request.app.locals.io, request.workspace._id, request.params.userId)
  response.status(204).end()
}))

export default router
