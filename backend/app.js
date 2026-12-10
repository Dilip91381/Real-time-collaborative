import process from 'node:process'
import cors from 'cors'
import express from 'express'
import mongoose from 'mongoose'
import authRoutes from './routes/auth.js'
import boardRoutes from './routes/boards.js'
import chatRoutes from './routes/chat.js'
import workspaceRoutes from './routes/workspaces.js'

const app = express()

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
}))
app.use(express.json())
app.set('io', { to: () => ({ emit: () => {} }), in: () => ({ disconnectSockets: () => {} }) })

app.get('/api/health', (_request, response) => {
  const databaseConnected = mongoose.connection.readyState === 1

  response.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'unavailable',
    database: databaseConnected ? 'connected' : 'disconnected',
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/chat', chatRoutes)
app.use('/api/workspaces', workspaceRoutes)
app.use('/api/boards', boardRoutes)

app.use((error, _request, response, next) => {
  if (response.headersSent) {
    next(error)
    return
  }

  console.error('API request failed:', error)
  const statusCode = error.type === 'entity.parse.failed'
    ? 400
    : error.name === 'ValidationError' || error.name === 'CastError'
      ? 400
      : 500
  const message = statusCode === 400 ? error.message : 'Internal server error.'

  response.status(statusCode).json({ error: message })
})

export default app
