import process from 'node:process'
import mongoose from 'mongoose'

export async function connectToDatabase() {
  const { MONGODB_URI } = process.env

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is not set. Copy server/.env.example to server/.env and configure it.')
  }

  await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  })

  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`)
}
