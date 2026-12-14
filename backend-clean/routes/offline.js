import { Router } from 'express'
import OfflineOperation from '../models/OfflineOperation.js'
import Workspace from '../models/Workspace.js'
import Board from '../models/Board.js'
import { HttpError, asyncRoute } from '../lib/errors.js'
import { requireAuth } from '../middleware/auth.js'
import {
  createCard, updateCard, moveCard, setCardArchived, deleteCard, createList, updateList, deleteList,
  updateBoard, addComment,
} from '../services/boardService.js'
import { emitBoardUpdate } from '../lib/realtime.js'

const router = Router()
router.use(requireAuth)

router.post('/replay', asyncRoute(async (request, response) => {
  if (!Array.isArray(request.body.operations)) throw new HttpError(400, 'operations must be an array.')
  const results = []
  for (const operation of request.body.operations) {
    if (!operation.operationId || !operation.type || !operation.payload) {
      results.push({ operationId: operation.operationId, status: 'failed', error: 'Invalid operation.' })
      continue
    }
    const existing = await OfflineOperation.findOne({ operationId: operation.operationId, user: request.user._id })
    if (existing) {
      results.push({ operationId: operation.operationId, status: existing.status, result: existing.result, error: existing.error })
      continue
    }
    try {
      const result = await replayOperation(request, operation)
      const saved = await OfflineOperation.create({
        operationId: operation.operationId,
        user: request.user._id,
        type: operation.type,
        status: 'applied',
        result: { boardRevision: result.revision },
      })
      results.push({ operationId: operation.operationId, status: saved.status, result: saved.result })
    } catch (error) {
      const status = error.status === 409 ? 'conflict' : 'failed'
      const saved = await OfflineOperation.create({
        operationId: operation.operationId,
        user: request.user._id,
        type: operation.type,
        status,
        error: error.message,
      })
      results.push({ operationId: operation.operationId, status, error: saved.error })
    }
  }
  response.json({ results })
}))

async function replayOperation(request, operation) {
  const payload = operation.payload
  const workspace = await Workspace.findById(payload.workspaceId)
  if (!workspace) throw new HttpError(404, 'Workspace not found.')
  const member = workspace.members.find((item) => String(item.user) === String(request.user._id))
  if (!member || member.role === 'Viewer') throw new HttpError(403, 'Workspace membership is required.')
  const board = await Board.findOne({ _id: payload.boardId, workspace: workspace._id })
  if (!board) throw new HttpError(404, 'Board not found.')
  let result
  switch (operation.type) {
    case 'card.create':
      result = await createCard({ board, workspace, actor: request.user._id, input: payload, expectedRevision: payload.expectedRevision })
      break
    case 'card.update':
      result = await updateCard({ board, workspace, actor: request.user._id, cardId: payload.cardId, input: payload, expectedRevision: payload.expectedRevision })
      break
    case 'card.move':
      result = await moveCard({ board, actor: request.user._id, cardId: payload.cardId, status: payload.status, index: payload.index, expectedRevision: payload.expectedRevision })
      break
    case 'card.archive':
      result = await setCardArchived({ board, actor: request.user._id, cardId: payload.cardId, archived: payload.archived !== false, expectedRevision: payload.expectedRevision })
      break
    case 'card.delete':
      result = await deleteCard({ board, actor: request.user._id, cardId: payload.cardId, expectedRevision: payload.expectedRevision })
      break
    case 'card.comment':
      result = await addComment({ board, actor: request.user._id, actorName: request.user.name, cardId: payload.cardId, body: payload.body, expectedRevision: payload.expectedRevision })
      break
    case 'board.update':
      result = await updateBoard({ board, actor: request.user._id, title: payload.title, expectedRevision: payload.expectedRevision })
      break
    case 'list.create':
      result = await createList({ board, actor: request.user._id, title: payload.title, expectedRevision: payload.expectedRevision })
      break
    case 'list.update':
      result = await updateList({ board, actor: request.user._id, listId: payload.listId, title: payload.title, archived: payload.archived, position: payload.position, expectedRevision: payload.expectedRevision })
      break
    case 'list.delete':
      result = await deleteList({ board, actor: request.user._id, listId: payload.listId, expectedRevision: payload.expectedRevision })
      break
    default:
      throw new HttpError(400, 'Unsupported offline operation.')
  }
  emitBoardUpdate(request.app.locals.io, workspace._id, board._id, 'board:updated', { board: result })
  return result
}

export default router
