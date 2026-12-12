import { Router } from 'express'
import Notification from '../models/Notification.js'
import Workspace from '../models/Workspace.js'
import Board from '../models/Board.js'
import User from '../models/User.js'
import { HttpError, asyncRoute } from '../lib/errors.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

router.get('/', asyncRoute(async (request, response) => {
  const memberships = await Workspace.find({ 'members.user': request.user._id }).select('_id').lean()
  const workspaceIds = memberships.map((workspace) => workspace._id)
  const now = new Date()
  const dueLimit = new Date(now.getTime() + 24 * 60 * 60 * 1000)
  const boards = await Board.find({
    workspace: { $in: workspaceIds },
    archived: false,
    'cards.archived': false,
  }).lean()

  const dueNotifications = []
  for (const board of boards) {
    for (const card of board.cards) {
      if (!card.dueDate || card.archived || !card.assignees?.length) continue
      const dueAt = new Date(`${card.dueDate}T23:59:59`)
      if (dueAt < now || dueAt > dueLimit) continue
      for (const recipient of card.assignees) {
        dueNotifications.push({
          updateOne: {
            filter: {
              dedupeKey: `due:${board._id}:${card.id}:${card.dueDate}:${recipient}`,
            },
            update: {
              $setOnInsert: {
                recipient,
                actor: request.user._id,
                workspace: board.workspace,
                board: board._id,
                card: card.id,
                type: 'due',
                message: `"${card.title}" is due within 24 hours.`,
                dedupeKey: `due:${board._id}:${card.id}:${card.dueDate}:${recipient}`,
              },
            },
            upsert: true,
          },
        })
      }
    }
  }
  if (dueNotifications.length) await Notification.bulkWrite(dueNotifications)

  const notifications = await Notification.find({ recipient: request.user._id })
    .populate('actor', 'name')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean()
  response.json({ notifications })
}))

router.patch('/:notificationId/read', asyncRoute(async (request, response) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: request.params.notificationId, recipient: request.user._id },
    { readAt: new Date() },
    { new: true },
  )
  if (!notification) throw new HttpError(404, 'Notification not found.')
  response.json({ notification })
}))

router.post('/read-all', asyncRoute(async (request, response) => {
  await Notification.updateMany(
    { recipient: request.user._id, readAt: { $exists: false } },
    { readAt: new Date() },
  )
  response.status(204).end()
}))

export default router
