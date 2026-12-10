import { Router } from 'express'
import ChatMessage from '../models/ChatMessage.js'
import { authenticate } from '../middleware/auth.js'
import { getMembership } from '../middleware/workspaceAccess.js'

const router = Router()
const messageLimit = 1000

function serializeMessage(message) {
  return {
    id: message._id.toString(),
    workspaceId: message.workspaceId.toString(),
    userId: message.userId.toString(),
    userName: message.userName,
    text: message.text,
    createdAt: message.createdAt,
  }
}

router.use(authenticate)

router.get('/workspaces/:workspaceId/messages', async (request, response) => {
  const { workspace, role } = await getMembership(request.params.workspaceId, request.user.id)
  if (!workspace || !role) return response.status(404).json({ error: 'Workspace not found.' })

  const messages = await ChatMessage.find({ workspaceId: workspace.id })
    .sort({ createdAt: -1, _id: -1 })
    .limit(50)
    .lean()
  response.json(messages.reverse().map(serializeMessage))
})

router.post('/workspaces/:workspaceId/messages', async (request, response) => {
  const { workspace, role } = await getMembership(request.params.workspaceId, request.user.id)
  if (!workspace || !role) return response.status(404).json({ error: 'Workspace not found.' })

  const text = typeof request.body?.text === 'string' ? request.body.text.trim() : ''
  if (!text) return response.status(400).json({ error: 'Message cannot be empty.' })
  if (text.length > messageLimit) return response.status(400).json({ error: `Message must be ${messageLimit} characters or fewer.` })

  const message = await ChatMessage.create({
    workspaceId: workspace.id,
    userId: request.user.id,
    userName: request.user.name,
    text,
  })
  const payload = serializeMessage(message)
  request.app.get('io').to(`workspace:${workspace.id}`).emit('chat:message', payload)
  response.status(201).json(payload)
})

export default router
