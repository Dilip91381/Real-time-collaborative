import mongoose from 'mongoose'

const memberSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, enum: ['Owner', 'Admin', 'Member', 'Viewer'], required: true },
}, { _id: false })

const workspaceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  members: { type: [memberSchema], default: [] },
}, { timestamps: true })

workspaceSchema.index({ 'members.user': 1 })

export default mongoose.model('Workspace', workspaceSchema)
