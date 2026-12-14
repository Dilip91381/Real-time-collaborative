import mongoose from 'mongoose'

const activitySchema = new mongoose.Schema({
  workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
  board: { type: mongoose.Schema.Types.ObjectId, ref: 'Board', required: true, index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true },
  entityType: { type: String, enum: ['board', 'list', 'card'], required: true },
  entityId: { type: String, required: true },
  before: { type: mongoose.Schema.Types.Mixed },
  after: { type: mongoose.Schema.Types.Mixed },
  beforeRevision: Number,
  afterRevision: Number,
  undoneAt: Date,
}, { timestamps: true })

activitySchema.index({ board: 1, entityType: 1, entityId: 1, createdAt: -1 })

export default mongoose.model('Activity', activitySchema)
