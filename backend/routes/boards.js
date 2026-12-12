import { Router } from 'express'
import Board from '../models/Board.js'
import { HttpError, asyncRoute } from '../lib/errors.js'
import { requireAuth, loadWorkspace, loadBoard, requireRole } from '../middleware/auth.js'
import {
  createBoard, updateBoard, setBoardArchived, deleteBoard, createList, updateList, deleteList, createCard, updateCard, moveCard,
  setCardArchived, deleteCard, addComment, updateChecklist, undoActivity, getActivities,
} from '../services/boardService.js'
import { emitBoardUpdate } from '../lib/realtime.js'

const router = Router()
router.use(requireAuth)

router.get('/:workspaceId', loadWorkspace, asyncRoute(async (request, response) => {
  const boards = await Board.find({ workspace: request.workspace._id, archived: false }).sort({ createdAt: -1 }).lean()
  response.json({ boards })
}))

router.post('/:workspaceId', loadWorkspace, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await createBoard({ workspace: request.workspace, actor: request.user._id, title: request.body.title })
  response.status(201).json({ board })
}))

router.get('/:workspaceId/:boardId', loadWorkspace, loadBoard, (request, response) => response.json({ board: request.board }))

router.patch('/:workspaceId/:boardId', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await updateBoard({ board: request.board, actor: request.user._id, title: request.body.title, expectedRevision: request.body.expectedRevision })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.json({ board })
}))

router.post('/:workspaceId/:boardId/lists', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await createList({ board: request.board, actor: request.user._id, title: request.body.title, expectedRevision: request.body.expectedRevision })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.status(201).json({ board })
}))

router.patch('/:workspaceId/:boardId/lists/:listId', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await updateList({
    board: request.board, actor: request.user._id, listId: request.params.listId,
    title: request.body.title, archived: request.body.archived, position: request.body.position,
    expectedRevision: request.body.expectedRevision,
  })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.json({ board })
}))

router.delete('/:workspaceId/:boardId/lists/:listId', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await deleteList({
    board: request.board, actor: request.user._id, listId: request.params.listId,
    expectedRevision: request.body.expectedRevision,
  })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.json({ board })
}))

router.post('/:workspaceId/:boardId/cards', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await createCard({
    board: request.board, workspace: request.workspace, actor: request.user._id,
    input: request.body, expectedRevision: request.body.expectedRevision,
  })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.status(201).json({ board })
}))

router.patch('/:workspaceId/:boardId/cards/:cardId', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await updateCard({
    board: request.board, workspace: request.workspace, actor: request.user._id,
    cardId: request.params.cardId, input: request.body, expectedRevision: request.body.expectedRevision,
  })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.json({ board })
}))

router.post('/:workspaceId/:boardId/cards/:cardId/move', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await moveCard({
    board: request.board, actor: request.user._id, cardId: request.params.cardId,
    status: request.body.status, index: request.body.index, expectedRevision: request.body.expectedRevision,
  })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.json({ board })
}))

router.post('/:workspaceId/:boardId/cards/:cardId/archive', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await setCardArchived({
    board: request.board, actor: request.user._id, cardId: request.params.cardId,
    archived: request.body.archived !== false, expectedRevision: request.body.expectedRevision,
  })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.json({ board })
}))

router.delete('/:workspaceId/:boardId/cards/:cardId', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await deleteCard({
    board: request.board, actor: request.user._id, cardId: request.params.cardId,
    expectedRevision: request.body.expectedRevision,
  })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.json({ board })
}))

router.post('/:workspaceId/:boardId/cards/:cardId/comments', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await addComment({
    board: request.board, actor: request.user._id, actorName: request.user.name, cardId: request.params.cardId,
    body: request.body.body ?? request.body.text, expectedRevision: request.body.expectedRevision,
  })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.status(201).json({ board })
}))

router.put('/:workspaceId/:boardId/cards/:cardId/checklist', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await updateChecklist({
    board: request.board, actor: request.user._id, cardId: request.params.cardId,
    checklist: request.body.checklist, expectedRevision: request.body.expectedRevision,
  })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.json({ board })
}))

router.get('/:workspaceId/:boardId/activity', loadWorkspace, loadBoard, asyncRoute(async (request, response) => {
  const activities = await getActivities(request.board, request.query.entityType, request.query.entityId)
  response.json({ activities })
}))

router.post('/:workspaceId/:boardId/activity/:activityId/undo', loadWorkspace, loadBoard, requireRole('Member'), asyncRoute(async (request, response) => {
  const board = await undoActivity({ activityId: request.params.activityId, actor: request.user._id, board: request.board })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:updated', { board })
  response.json({ board })
}))

router.post('/:workspaceId/:boardId/archive', loadWorkspace, loadBoard, requireRole('Admin'), asyncRoute(async (request, response) => {
  const board = await setBoardArchived({ board: request.board, actor: request.user._id, archived: true })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:archived', { boardId: board._id })
  response.json({ board })
}))

router.delete('/:workspaceId/:boardId', loadWorkspace, loadBoard, requireRole('Admin'), asyncRoute(async (request, response) => {
  await deleteBoard({ board: request.board, actor: request.user._id })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, request.board._id, 'board:deleted', { boardId: request.board._id })
  response.status(204).end()
}))

router.post('/:workspaceId/:boardId/restore', loadWorkspace, loadBoard, requireRole('Admin'), asyncRoute(async (request, response) => {
  const board = await setBoardArchived({ board: request.board, actor: request.user._id, archived: false })
  emitBoardUpdate(request.app.locals.io, request.workspace._id, board._id, 'board:restored', { boardId: board._id })
  response.json({ board })
}))

router.use((_request, _response, next) => next(new HttpError(404, 'Route not found.')))

export default router
