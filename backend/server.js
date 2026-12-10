import process from 'node:process'
import 'dotenv/config'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import jwt from 'jsonwebtoken'
import app from './app.js'
import { connectToDatabase } from './config/database.js'
import mongoose from 'mongoose'
import User from './models/User.js'
import Board from './models/Board.js'
import { getMembership } from './middleware/workspaceAccess.js'

const port = Number(process.env.PORT) || 5000

async function startServer() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set. Add a long random value to backend/.env.')
  await connectToDatabase()

  const server = createServer(app)
  const io = new Server(server, {
    cors: { origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' },
  })
  app.set('io', io)
  io.use(async (socket, next) => {
    try {
      const payload = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET)
      const user = await User.findById(payload.sub).select('_id name email')
      if (!user) return next(new Error('Unauthorized'))
      socket.data.user = user
      next()
    } catch {
      next(new Error('Unauthorized'))
    }
  })
  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.user.id}`)
    socket.data.editingCards = new Set()
    socket.on('workspace:join', async (workspaceId) => {
      if (typeof workspaceId !== 'string') {
        socket.emit('workspace:error', { error: 'Invalid workspace.' })
        return
      }
      try {
        const { role } = await getMembership(workspaceId, socket.data.user.id)
        if (!role) {
          socket.emit('workspace:error', { error: 'Workspace not found.' })
          return
        }
        socket.join(`workspace:${workspaceId}`)
        socket.emit('workspace:joined', { workspaceId })
      } catch (error) {
        console.error('Failed to authorize workspace chat:', error)
        socket.emit('workspace:error', { error: 'Unable to join workspace chat.' })
      }
    })
    socket.on('workspace:leave', (workspaceId) => {
      if (typeof workspaceId === 'string') socket.leave(`workspace:${workspaceId}`)
    })
    socket.on('board:join', async (boardId) => {
      if (typeof boardId !== 'string') return
      const board = await Board.findById(boardId).select('workspaceId archived')
      if (!board || board.archived) return
      const { role } = await getMembership(board.workspaceId, socket.data.user.id)
      if (!role) return
      socket.join(`board:${boardId}`)
      socket.emit('board:joined', { boardId, role })
      const sockets = await io.in(`board:${boardId}`).fetchSockets()
      io.to(`board:${boardId}`).emit('board:presence', sockets.map((item) => ({
        id: item.data.user.id,
        name: item.data.user.name,
      })))
    })
    socket.on('board:leave', async (boardId) => {
      if (typeof boardId !== 'string') return
      const room = `board:${boardId}`
      socket.leave(room)
      const sockets = await io.in(room).fetchSockets()
      io.to(room).emit('board:presence', sockets.map((item) => ({
        id: item.data.user.id,
        name: item.data.user.name,
      })))
    })
    socket.on('card:editing', async ({ boardId, cardId, editing }) => {
      if (typeof boardId !== 'string' || typeof cardId !== 'string' || typeof editing !== 'boolean') return
      const board = await Board.findById(boardId).select('workspaceId')
      if (!board) return
      const { role } = await getMembership(board.workspaceId, socket.data.user.id)
      if (!role || role === 'Viewer' || !socket.rooms.has(`board:${boardId}`)) return
      if (editing) socket.data.editingCards.add(`${boardId}:${cardId}`)
      else socket.data.editingCards.delete(`${boardId}:${cardId}`)
      socket.to(`board:${boardId}`).emit('card:editing', {
        cardId,
        userId: socket.data.user.id,
        userName: socket.data.user.name,
        editing,
      })
    })
    socket.on('disconnecting', async () => {
      for (const cardRef of socket.data.editingCards) {
        const [boardId, cardId] = cardRef.split(':')
        socket.to(`board:${boardId}`).emit('card:editing', {
          cardId,
          userId: socket.data.user.id,
          userName: socket.data.user.name,
          editing: false,
        })
      }
      for (const room of socket.rooms) {
        if (!room.startsWith('board:')) continue
        const sockets = await io.in(room).fetchSockets()
        io.to(room).emit('board:presence', sockets.filter((item) => item.id !== socket.id).map((item) => ({
          id: item.data.user.id,
          name: item.data.user.name,
        })))
      }
    })
  })

  server.listen(port, () => {
    console.log(`Taskflow API listening on port ${port}`)
  })

  async function shutdown(signal) {
    console.log(`${signal} received; closing server and MongoDB connection`)
    io.close(async () => {
      await mongoose.disconnect()
    })
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
}

startServer().catch((error) => {
  console.error('Failed to start Taskflow API:', error.message)
  process.exitCode = 1
})
