import { Router } from 'express'
import bcrypt from 'bcryptjs'
import Board from '../models/Board.js'
import User from '../models/User.js'
import Workspace from '../models/Workspace.js'
import { authenticate, issueToken } from '../middleware/auth.js'

const router = Router()
const initialCards = [
  { title: 'Map out the next release', description: 'Agree on scope and success metrics with the team.', status: 'todo', priority: 'high', category: 'Planning', position: 0 },
  { title: 'Polish the board experience', description: 'Make everyday collaboration feel effortless.', status: 'progress', priority: 'medium', category: 'Design', position: 0 },
  { title: 'Review onboarding feedback', description: 'Summarize the feedback from the latest user interviews.', status: 'review', priority: 'low', category: 'Research', position: 0 },
  { title: 'Ship the first milestone', description: 'Celebrate the small wins along the way.', status: 'done', priority: 'medium', category: 'Delivery', position: 0 },
]

router.post('/register', async (request, response) => {
  const { name, email, password, workspaceName } = request.body || {}
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    return response.status(400).json({ error: 'Name must be between 2 and 80 characters.' })
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return response.status(400).json({ error: 'Enter a valid email address.' })
  }
  if (typeof password !== 'string' || password.length < 10 || password.length > 200) {
    return response.status(400).json({ error: 'Password must be at least 10 characters.' })
  }

  const normalizedEmail = email.toLowerCase().trim()
  if (await User.exists({ email: normalizedEmail })) {
    return response.status(409).json({ error: 'An account with that email already exists.' })
  }

  let user
  try {
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 12),
    })
  } catch (error) {
    if (error.code === 11000) return response.status(409).json({ error: 'An account with that email already exists.' })
    throw error
  }
  const workspace = await Workspace.create({
    name: typeof workspaceName === 'string' && workspaceName.trim()
      ? workspaceName.trim().slice(0, 100)
      : `${name.trim()}'s workspace`,
    members: [{ userId: user.id, role: 'Owner' }],
  })
  const lists = [
    { id: 'todo', title: 'To do', position: 0 },
    { id: 'progress', title: 'In progress', position: 1 },
    { id: 'review', title: 'In review', position: 2 },
    { id: 'done', title: 'Done', position: 3 },
  ]
  const board = await Board.create({
    workspaceId: workspace.id,
    title: 'Team board',
    lists,
    cards: initialCards,
  })
  response.status(201).json({
    token: issueToken(user),
    user: { id: user.id, name: user.name, email: user.email },
    workspaces: [{ id: workspace.id, name: workspace.name, role: 'Owner' }],
    boards: [{ id: board.id, title: board.title, workspaceId: workspace.id }],
  })
})

router.post('/login', async (request, response) => {
  const { email, password } = request.body || {}
  if (typeof email !== 'string' || typeof password !== 'string') {
    return response.status(400).json({ error: 'Email and password are required.' })
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() })
  if (!user || !await bcrypt.compare(password, user.passwordHash)) {
    return response.status(401).json({ error: 'Email or password is incorrect.' })
  }
  const workspaces = await Workspace.find({ 'members.userId': user.id })
  const boards = await Board.find({ workspaceId: { $in: workspaces.map(({ id }) => id) }, archived: { $ne: true } }).select('_id title')
  response.json({
    token: issueToken(user),
    user: { id: user.id, name: user.name, email: user.email },
    workspaces: workspaces.map((workspace) => ({
      id: workspace.id,
      name: workspace.name,
      role: workspace.members.find((member) => member.userId.equals(user.id)).role,
    })),
    boards: boards.map((board) => ({ id: board.id, title: board.title })),
  })
})

router.get('/me', authenticate, async (request, response) => {
  const workspaces = await Workspace.find({ 'members.userId': request.user.id })
  const boards = await Board.find({ workspaceId: { $in: workspaces.map(({ id }) => id) }, archived: { $ne: true } }).select('_id title workspaceId')
  response.json({
    user: { id: request.user.id, name: request.user.name, email: request.user.email },
    workspaces: workspaces.map((workspace) => ({
      id: workspace.id,
      name: workspace.name,
      role: workspace.members.find((member) => member.userId.equals(request.user.id)).role,
    })),
    boards: boards.map((board) => ({ id: board.id, title: board.title, workspaceId: board.workspaceId.toString() })),
  })
})

export default router
