import 'dotenv/config'
import http from 'node:http'
import mongoose from 'mongoose'
import { createApp } from './app.js'
import { createSocketServer } from './socket.js'

const port = Number(process.env.PORT) || 5000
const mongoUri = process.env.MONGODB_URI

if (!mongoUri) throw new Error('MONGODB_URI is required.')
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required.')
if (!process.env.API_KEY) throw new Error('API_KEY is required.')

mongoose.set('strictQuery', true)

async function start() {
  await mongoose.connect(mongoUri, {
    maxPoolSize: 20,
    minPoolSize: 2,
    maxIdleTimeMS: 300_000,
    serverSelectionTimeoutMS: 5_000,
    socketTimeoutMS: 30_000,
  })
  console.log('Connected to MongoDB.')
  const app = createApp()
  const server = http.createServer(app)
  const io = createSocketServer(server)
  app.locals.io = io
  server.listen(port, () => console.log(`Taskflow API listening on http://localhost:${port}`))
}

async function shutdown() {
  await mongoose.disconnect()
  process.exit(0)
}

start().catch((error) => {
  console.error('Could not start Taskflow API.', error)
  process.exit(1)
})

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
