import mongoose from 'mongoose'

const offlineOperationSchema = new mongoose.Schema({
  operationId: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, required: true },
  status: { type: String, enum: ['applied', 'conflict', 'failed'], required: true },
  result: mongoose.Schema.Types.Mixed,
  error: String,
}, { timestamps: true })

offlineOperationSchema.index({ user: 1, operationId: 1 }, { unique: true })

export default mongoose.model('OfflineOperation', offlineOperationSchema)
