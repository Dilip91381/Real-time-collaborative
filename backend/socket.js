import { Server } from 'socket.io'
import Workspace from './models/Workspace.js'
import Board from './models/Board.js'
import User from './models/User.js'
import { verifyToken } from './lib/auth.js'

const presence = new Map()

export function createSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
      credentials: true,
    },
  })

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || cookieToken(socket.handshake.headers.cookie)
      if (!token) return next(new Error('Authentication required'))
      const payload = verifyToken(token)
      const user = await User.findById(payload.sub)
      if (!user || user.disabledAt) return next(new Error('Authentication required'))
      socket.data.userId = String(user._id)
      socket.data.user = { id: String(user._id), name: user.name, email: user.email }
      socket.data.workspaceIds = new Set()
      socket.data.boardIds = new Set()
      next()
    } catch {
      next(new Error('Authentication required'))
    }
  })

  io.on('connection', (socket) => {
    socket.on('workspace:join', async ({ workspaceId }, acknowledge = () => {}) => {
      try {
        const workspace = await Workspace.findById(workspaceId)
        if (!workspace?.members.some((member) => String(member.user) === socket.data.userId)) {
          throw new Error('Workspace membership required')
        }
        socket.join(`workspace:${workspaceId}`)
        socket.data.workspaceIds.add(String(workspaceId))
        acknowledge({ ok: true })
      } catch (error) {
        acknowledge({ ok: false, error: error.message })
      }
    })

    socket.on('board:join', async ({ workspaceId, boardId }, acknowledge = () => {}) => {
      try {
        const workspace = await Workspace.findById(workspaceId)
        if (!workspace?.members.some((member) => String(member.user) === socket.data.userId)) {
          throw new Error('Workspace membership required')
        }
        const board = await Board.findOne({ _id: boardId, workspace: workspaceId })
        if (!board) throw new Error('Board membership required')
        const room = `board:${boardId}`
        socket.join(room)
        socket.data.boardIds.add(String(boardId))
        const users = presence.get(room) || new Map()
        users.set(socket.id, socket.data.user)
        presence.set(room, users)
        io.to(room).emit('presence:update', { boardId, users: [...users.values()] })
        acknowledge({ ok: true })
      } catch (error) {
        acknowledge({ ok: false, error: error.message })
      }
    })

    socket.on('card:editing', ({ boardId, cardId, editing }) => {
      if (socket.data.boardIds.has(String(boardId))) {
        socket.to(`board:${boardId}`).emit('card:editing', {
          boardId,
          cardId,
          editing: Boolean(editing),
          userName: socket.data.user.name,
        })
      }
    })

    socket.on('disconnect', () => {
      for (const boardId of socket.data.boardIds) {
        const room = `board:${boardId}`
        const users = presence.get(room)
        if (!users) continue
        users.delete(socket.id)
        if (users.size === 0) presence.delete(room)
        io.to(room).emit('presence:update', { boardId, users: [...users.values()] })
      }
    })
  })

  return io
}

function cookieToken(cookieHeader = '') {
  const match = cookieHeader.split(';').map((item) => item.trim()).find((item) => item.startsWith('access_token='))
  return match ? decodeURIComponent(match.slice('access_token='.length)) : undefined
}
