export function readOfflineQueue(storage, key) {
  const value = storage.getItem(key)
  if (!value) return []
  const queue = JSON.parse(value)
  if (!Array.isArray(queue)) throw new Error('The saved offline changes are invalid.')
  return queue
}

export function writeOfflineQueue(storage, key, queue) {
  storage.setItem(key, JSON.stringify(queue))
}

export function enqueueOfflineOperation(storage, key, operation) {
  const queue = readOfflineQueue(storage, key)
  queue.push(operation)
  writeOfflineQueue(storage, key, queue)
  return queue
}

export function applyOfflineOperation(board, operation) {
  if (!board) return board
  const next = structuredClone(board)
  const { kind, cardId, body } = operation
  if (kind === 'create-card' && !next.cards.some((card) => card.id === body.id)) {
    next.cards.push({ ...body, comments: [], checklist: [], archived: false })
  }
  if (kind === 'edit-card') {
    const card = next.cards.find((item) => item.id === cardId)
    if (card) Object.assign(card, body)
  }
  if (kind === 'move-card') {
    const card = next.cards.find((item) => item.id === cardId)
    if (card) {
      card.status = body.status
      const lane = next.cards.filter((item) => item.status === body.status && !item.archived && item.id !== cardId).sort((a, b) => a.position - b.position)
      lane.splice(Math.min(body.position, lane.length), 0, card)
      lane.forEach((item, index) => { item.position = index })
    }
  }
  if (kind === 'archive-card') {
    const card = next.cards.find((item) => item.id === cardId)
    if (card) card.archived = body.archived
  }
  if (kind === 'create-list') next.lists.push({ id: body.id, title: body.title, position: next.lists.length, archived: false })
  return next
}

export async function replayOfflineQueue(queue, send, onApplied, onRejected) {
  const pending = [...queue]
  while (pending.length) {
    try {
      const result = await send(pending[0])
      onApplied?.(pending[0], result)
      pending.shift()
    } catch (error) {
      if (!error.status) return { pending, error }
      const failed = pending.shift()
      onRejected?.(failed, error)
    }
  }
  return { pending, error: null }
}
