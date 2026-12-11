export function emitBoardUpdate(io, workspaceId, boardId, event, payload) {
  io?.to(`workspace:${workspaceId}`).to(`board:${boardId}`).emit(event, payload)
}

export function disconnectWorkspaceMember(io, workspaceId, userId) {
  if (!io) return
  for (const socket of io.sockets.sockets.values()) {
    if (String(socket.data.userId) === String(userId) && socket.data.workspaceIds?.has(String(workspaceId))) {
      socket.emit('workspace:removed', { workspaceId: String(workspaceId) })
      socket.disconnect(true)
    }
  }
}
