import mongoose from 'mongoose'

const workspaceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  members: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['Owner', 'Admin', 'Member', 'Viewer'], required: true },
  }],
  invitations: [{
    tokenHash: { type: String, required: true },
    email: { type: String, lowercase: true, trim: true, default: '' },
    role: { type: String, enum: ['Admin', 'Member', 'Viewer'], default: 'Member' },
    expiresAt: { type: Date, required: true },
  }],
}, { timestamps: true })

export default mongoose.model('Workspace', workspaceSchema)
