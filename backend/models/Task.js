import mongoose from 'mongoose'

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 160,
  },
  description: {
    type: String,
    default: '',
    maxlength: 2000,
  },
  status: {
    type: String,
    enum: ['todo', 'progress', 'review', 'done'],
    default: 'todo',
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  },
  category: {
    type: String,
    default: 'General',
    trim: true,
  },
  dueDate: {
    type: String,
    default: '',
  },
  assignee: {
    type: String,
    default: 'JD',
    trim: true,
  },
  assigneeColor: {
    type: String,
    default: '#e5c779',
  },
}, {
  timestamps: true,
})

export default mongoose.model('Task', taskSchema)
