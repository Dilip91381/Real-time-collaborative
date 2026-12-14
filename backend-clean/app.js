import cors from 'cors'
import express from 'express'
import cookieParser from 'cookie-parser'
import authRoutes from './routes/auth.js'
import workspaceRoutes from './routes/workspaces.js'
import boardRoutes from './routes/boards.js'
import offlineRoutes from './routes/offline.js'
import notificationRoutes from './routes/notifications.js'
import internalRoutes from './routes/internal.js'
import { HttpError } from './lib/errors.js'

export function createApp(io) {
  const app = express()
  app.disable('x-powered-by')
  app.locals.io = io
  app.use(cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  }))
  app.use(cookieParser())
  app.use(express.json({ limit: '1mb' }))

  app.get('/api/health', (_request, response) => response.json({ status: 'ok' }))
  app.use('/api/auth', authRoutes)
  app.use('/api/workspaces', workspaceRoutes)
  app.use('/api/boards', boardRoutes)
  app.use('/api/offline', offlineRoutes)
  app.use('/api/notifications', notificationRoutes)
  app.use('/api/internal', internalRoutes)

  app.use((_request, _response, next) => next(new HttpError(404, 'Route not found.')))
  app.use((error, _request, response, _next) => {
    const status = error.status || (error.name === 'ValidationError' || error.name === 'CastError' ? 400 : 500)
    if (status >= 500) console.error(error)
    response.status(status).json({
      error: error.message || 'The server could not complete the request.',
      ...(error.details ? { details: error.details } : {}),
    })
  })
  return app
}

export default createApp()
