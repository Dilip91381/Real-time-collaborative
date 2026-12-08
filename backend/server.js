import process from 'node:process'
import 'dotenv/config'
import app from './app.js'
import { connectToDatabase } from './config/database.js'
import { seedTasksIfEmpty } from './config/seedTasks.js'
import mongoose from 'mongoose'

const port = Number(process.env.PORT) || 5000

async function startServer() {
  await connectToDatabase()
  await seedTasksIfEmpty()

  const server = app.listen(port, () => {
    console.log(`Taskflow API listening on port ${port}`)
  })

  async function shutdown(signal) {
    console.log(`${signal} received; closing server and MongoDB connection`)
    server.close(async (error) => {
      if (error) {
        console.error('Failed to close HTTP server:', error)
        process.exitCode = 1
      }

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
