import mongoose from 'mongoose'
import { randomUUID } from 'node:crypto'

const checklistItemSchema = new mongoose.Schema({
  id: { type: String, default: randomUUID },
  text: { type: String, trim: true, maxlength: 240 },
  done: { type: Boolean, default: false },
}, { _id: false })

const commentSchema = new mongoose.Schema({
  id: { type: String, default: randomUUID },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String, required: true },
  text: { type: String, required: true, maxlength: 2000 },
  createdAt: { type: Date, default: Date.now },
}, { _id: false })

const cardSchema = new mongoose.Schema({
  id: { type: String, default: randomUUID },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, default: '', maxlength: 5000 },
  status: { type: String, default: 'todo' },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  category: { type: String, default: 'General', trim: true },
  dueDate: { type: String, default: '' },
  assignees: [{ type: String, lowercase: true, trim: true }],
  labels: [{ type: String, trim: true, maxlength: 40 }],
  checklist: [checklistItemSchema],
  comments: [commentSchema],
  position: { type: Number, default: 0 },
  archived: { type: Boolean, default: false },
  updatedBy: { type: String, default: '' },
  modifiedRevision: { type: Number, default: 0 },
}, { _id: false })

const activitySchema = new mongoose.Schema({
  id: { type: String, default: randomUUID },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String, required: true },
  action: { type: String, required: true },
  cardId: { type: String, default: '' },
  cardTitle: { type: String, default: '' },
  revision: { type: Number, required: true },
  snapshot: { type: mongoose.Schema.Types.Mixed, default: null },
  createdAt: { type: Date, default: Date.now },
}, { _id: false })

const listSchema = new mongoose.Schema({
  id: { type: String, default: randomUUID },
  title: { type: String, required: true, trim: true, maxlength: 80 },
  position: { type: Number, default: 0 },
  archived: { type: Boolean, default: false },
}, { _id: false })

const boardSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  archived: { type: Boolean, default: false },
  lists: [listSchema],
  cards: [cardSchema],
  activity: [activitySchema],
  revision: { type: Number, default: 0 },
}, { timestamps: true, optimisticConcurrency: true })

export default mongoose.model('Board', boardSchema)
