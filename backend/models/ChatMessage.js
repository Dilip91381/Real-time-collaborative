import mongoose from 'mongoose'

const chatMessageSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String, required: true, maxlength: 80 },
  text: { type: String, required: true, trim: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now },
})

chatMessageSchema.index({ workspaceId: 1, createdAt: -1 })

export default mongoose.model('ChatMessage', chatMessageSchema)
