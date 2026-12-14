import User from '../models/User.js'
import Workspace from '../models/Workspace.js'
import Board from '../models/Board.js'
import { HttpError } from '../lib/errors.js'
import { tokenFromRequest, verifyToken } from '../lib/auth.js'

const rank = { Viewer: 0, Member: 1, Admin: 2, Owner: 3 }

export async function requireAuth(request, _response, next) {
  try {
    const token = tokenFromRequest(request)
    if (!token) throw new HttpError(401, 'Authentication required.')
    const payload = verifyToken(token)
    const user = await User.findById(payload.sub)
    if (!user || user.disabledAt) throw new HttpError(401, 'Authentication is no longer valid.')
    request.user = user
    next()
  } catch (error) {
    next(error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError'
      ? new HttpError(401, 'Authentication is no longer valid.')
      : error)
  }
}

export function requireRole(...roles) {
  return (request, _response, next) => {
    const role = request.membership?.role
    if (!role || !roles.some((required) => rank[role] >= rank[required])) {
      return next(new HttpError(403, 'You do not have permission for this action.'))
    }
    next()
  }
}

export async function loadWorkspace(request, _response, next) {
  try {
    const workspace = await Workspace.findById(request.params.workspaceId)
    if (!workspace) throw new HttpError(404, 'Workspace not found.')
    const membership = workspace.members.find((member) => String(member.user) === String(request.user._id))
    if (!membership) throw new HttpError(403, 'Workspace membership is required.')
    request.workspace = workspace
    request.membership = membership
    next()
  } catch (error) {
    next(error)
  }
}

export async function loadBoard(request, _response, next) {
  try {
    const board = await Board.findOne({ _id: request.params.boardId, workspace: request.workspace._id })
    if (!board) throw new HttpError(404, 'Board not found.')
    request.board = board
    next()
  } catch (error) {
    next(error)
  }
}
