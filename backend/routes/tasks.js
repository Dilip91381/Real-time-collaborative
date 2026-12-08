import { Router } from 'express'
import mongoose from 'mongoose'
import Task from '../models/Task.js'

const router = Router()
const editableFields = ['title', 'description', 'status', 'priority', 'category', 'dueDate', 'assignee', 'assigneeColor']

function serializeTask(task) {
  const { _id, ...fields } = task.toObject()
  delete fields.__v
  return { id: _id.toString(), ...fields }
}

router.get('/', async (_request, response) => {
  const tasks = await Task.find().sort({ createdAt: 1, _id: 1 })
  response.json(tasks.map(serializeTask))
})

router.post('/', async (request, response) => {
  if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
    return response.status(400).json({ error: 'A task object is required.' })
  }

  const task = await Task.create(request.body)
  response.status(201).json(serializeTask(task))
})

router.patch('/:id', async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid task ID.' })
  }

  if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
    return response.status(400).json({ error: 'Provide a task object with editable fields.' })
  }

  const updates = Object.fromEntries(
    editableFields
      .filter((field) => Object.hasOwn(request.body, field))
      .map((field) => [field, request.body[field]]),
  )

  if (Object.keys(updates).length === 0) {
    return response.status(400).json({ error: 'Provide at least one editable task field.' })
  }

  const task = await Task.findByIdAndUpdate(request.params.id, updates, {
    new: true,
    runValidators: true,
  })

  if (!task) {
    return response.status(404).json({ error: 'Task not found.' })
  }

  response.json(serializeTask(task))
})

router.delete('/:id', async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid task ID.' })
  }

  const task = await Task.findByIdAndDelete(request.params.id)

  if (!task) {
    return response.status(404).json({ error: 'Task not found.' })
  }

  response.status(204).end()
})

export default router
