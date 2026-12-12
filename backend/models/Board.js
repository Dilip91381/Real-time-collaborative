import mongoose from 'mongoose'

const listSchema = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String, required: true, trim: true },
  position: { type: Number, required: true },
  archived: { type: Boolean, default: false },
}, { _id: false })

const commentSchema = new mongoose.Schema({
  id: { type: String, required: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  authorName: { type: String, default: '' },
  body: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
}, { _id: false })

const checklistItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String, required: true, trim: true },
  done: { type: Boolean, default: false },
}, { _id: false })

const cardSchema = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  status: { type: String, required: true },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  labels: { type: [String], default: [] },
  dueDate: { type: String, default: '' },
  assignees: { type: [mongoose.Schema.Types.ObjectId], ref: 'User', default: [] },
  position: { type: Number, default: 0 },
  comments: { type: [commentSchema], default: [] },
  checklist: { type: [checklistItemSchema], default: [] },
  archived: { type: Boolean, default: false },
  revision: { type: Number, default: 1, min: 1 },
}, { _id: false })

const boardSchema = new mongoose.Schema({
  workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
  title: { type: String, required: true, trim: true },
  lists: { type: [listSchema], default: [] },
  cards: { type: [cardSchema], default: [] },
  revision: { type: Number, default: 1, min: 1 },
  archived: { type: Boolean, default: false },
}, { timestamps: true })

boardSchema.index({ workspace: 1, title: 1 })

export default mongoose.model('Board', boardSchema)
