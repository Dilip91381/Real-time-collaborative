import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import User from '../models/User.js'
import Workspace from '../models/Workspace.js'
import Board from '../models/Board.js'
import { HttpError, asyncRoute } from '../lib/errors.js'
import { setAuthCookie, signToken } from '../lib/auth.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

const defaultLists = [
  { id: 'todo', title: 'To do', position: 0, archived: false },
  { id: 'progress', title: 'In progress', position: 1, archived: false },
  { id: 'review', title: 'In review', position: 2, archived: false },
  { id: 'done', title: 'Done', position: 3, archived: false },
]

async function createInitialWorkspace(user, workspaceName) {
  const workspace = await Workspace.create({
    name: workspaceName?.trim() || `${user.name}'s workspace`,
    members: [{ user: user._id, role: 'Owner' }],
  })
  const board = await Board.create({
    workspace: workspace._id,
    title: 'My board',
    lists: defaultLists,
  })
  return { workspace, board }
}

async function signup(request, response) {
  const { email, name, password } = request.body
  if (!email || !name?.trim() || !password || password.length < 10) {
    throw new HttpError(400, 'Name, email, and a password of at least 10 characters are required.')
  }
  if (await User.exists({ email: email.toLowerCase().trim() })) {
    throw new HttpError(409, 'An account already exists for this email.')
  }
  const user = await User.create({
    email: email.toLowerCase().trim(),
    name: name.trim(),
    passwordHash: await User.hashPassword(password),
  })
  const initial = await createInitialWorkspace(user, request.body.workspaceName)
  const token = signToken(user)
  setAuthCookie(response, token)
  response.status(201).json({ user: publicUser(user), token, ...publicSession(initial) })
}

router.post('/signup', asyncRoute(signup))
router.post('/register', asyncRoute(signup))

router.post('/login', loginLimiter, asyncRoute(async (request, response) => {
  const { email, password } = request.body
  if (!email || !password) throw new HttpError(400, 'Email and password are required.')
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash')
  if (!user || user.disabledAt || !await user.verifyPassword(password)) {
    throw new HttpError(401, 'Invalid email or password.')
  }
  const token = signToken(user)
  setAuthCookie(response, token)
  response.json({ user: publicUser(user), token })
}))

router.post('/logout', requireAuth, (_request, response) => {
  response.clearCookie('access_token', { httpOnly: true, sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', secure: process.env.NODE_ENV === 'production' })
  response.status(204).end()
})

router.get('/me', requireAuth, asyncRoute(async (request, response) => {
  let workspaces = await Workspace.find({ 'members.user': request.user._id }).lean()
  let boards = []
  if (workspaces.length) {
    boards = await Board.find({
      workspace: { $in: workspaces.map((workspace) => workspace._id) },
    }).sort({ createdAt: -1 }).lean()
  } else {
    const initial = await createInitialWorkspace(request.user)
    workspaces = [initial.workspace.toObject()]
    boards = [initial.board.toObject()]
  }
  response.json({
    user: publicUser(request.user),
    workspaces: workspaces.map((workspace) => publicWorkspace(workspace, request.user._id)),
    boards: boards.map(publicBoard),
  })
}))

function publicUser(user) {
  return { id: String(user._id), email: user.email, name: user.name }
}

function publicWorkspace(workspace, userId) {
  const membership = workspace.members.find((member) => String(member.user) === String(userId))
  return {
    id: String(workspace._id),
    name: workspace.name,
    role: membership?.role,
  }
}

function publicBoard(board) {
  return {
    ...board,
    id: String(board._id),
    workspaceId: String(board.workspace),
  }
}

function publicSession({ workspace, board }) {
  return {
    workspaces: [publicWorkspace(workspace.toObject(), workspace.members[0].user)],
    boards: [publicBoard(board.toObject())],
  }
}

export default router
