import { useCallback, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { getToken, jsonRequest, request, setToken } from './api/client'
import './App.css'
import './board.css'

const columns = [
  { id: 'todo', title: 'To do' },
  { id: 'progress', title: 'In progress' },
  { id: 'review', title: 'In review' },
  { id: 'done', title: 'Done' },
]

function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '', workspaceName: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await jsonRequest(`/auth/${mode}`, 'POST', form)
      setToken(result.token)
      onAuthenticated(result)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="brand-mark">T</div>
        <p className="eyebrow">TASKFLOW · TEAM WORKSPACE</p>
        <h1>{mode === 'login' ? 'Welcome back' : 'Make work move together'}</h1>
        <p className="auth-subtitle">Plan, track, and ship together in real time.</p>
        {mode === 'register' && <>
          <label>Your name<input autoComplete="name" required minLength="2" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label>Workspace name<input value={form.workspaceName} placeholder="e.g. Studio North" onChange={(event) => setForm({ ...form, workspaceName: event.target.value })} /></label>
        </>}
        <label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
        <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 10 : 1} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <p className="auth-switch">{mode === 'login' ? 'New to Taskflow?' : 'Already have an account?'} <button type="button" onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p>
      </form>
    </main>
  )
}

function CardDialog({ card, listId, board, canEdit, editingUsers, onClose, onSave, onComment, onArchive, onDelete }) {
  const [form, setForm] = useState(() => ({
    title: card?.title || '',
    description: card?.description || '',
    priority: card?.priority || 'medium',
    dueDate: card?.dueDate || '',
    assignees: (card?.assignees || []).join(', '),
    labels: (card?.labels || []).join(', '),
  }))
  const [checklist, setChecklist] = useState(card?.checklist || [])
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (!form.title.trim()) return
    setBusy(true)
    const saved = await onSave({
      ...form,
      title: form.title.trim(),
      assignees: form.assignees.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean),
      labels: form.labels.split(',').map((item) => item.trim()).filter(Boolean),
      checklist,
      status: card?.status || listId,
      baseRevision: card?.revision,
    })
    setBusy(false)
    if (saved) onClose()
  }

  return (
    <div className="dialog-scrim" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="card-dialog" role="dialog" aria-modal="true" aria-labelledby="card-dialog-title">
        <header className="dialog-heading"><div><p className="eyebrow">{card ? 'CARD DETAILS' : 'NEW CARD'}</p><h2 id="card-dialog-title">{card ? 'Shape the next step' : 'Add to the board'}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog">×</button></header>
        <form onSubmit={submit}>
          <label>Title<input autoFocus disabled={!canEdit} required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
          <label>Description<textarea disabled={!canEdit} rows="5" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
          <div className="form-grid">
            <label>Priority<select disabled={!canEdit} value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
            <label>Due date<input disabled={!canEdit} type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></label>
          </div>
          <label>Assignees <small>Separate emails with commas</small><input disabled={!canEdit} value={form.assignees} onChange={(event) => setForm({ ...form, assignees: event.target.value })} /></label>
          <label>Labels <small>Separate labels with commas</small><input disabled={!canEdit} value={form.labels} onChange={(event) => setForm({ ...form, labels: event.target.value })} /></label>
          <div className="checklist-editor"><div><strong>Checklist</strong>{canEdit && <button type="button" onClick={() => setChecklist((items) => [...items, { id: crypto.randomUUID(), text: '', done: false }])}>＋ Add item</button>}</div>
            {checklist.map((item, index) => <label className="checklist-item" key={item.id}><input type="checkbox" disabled={!canEdit} checked={item.done} onChange={(event) => setChecklist((items) => items.map((entry, itemIndex) => itemIndex === index ? { ...entry, done: event.target.checked } : entry))} /><input disabled={!canEdit} value={item.text} onChange={(event) => setChecklist((items) => items.map((entry, itemIndex) => itemIndex === index ? { ...entry, text: event.target.value } : entry))} /><button type="button" disabled={!canEdit} onClick={() => setChecklist((items) => items.filter((_, itemIndex) => itemIndex !== index))}>×</button></label>)}
          </div>
          {card?.comments?.length > 0 && <div className="comment-history"><h3>Comments</h3>{card.comments.map((item) => <p key={item.id}><strong>{item.userName}</strong> {item.text}</p>)}</div>}
          {(board?.activity || []).filter((item) => item.cardId === card?.id).length > 0 && <div className="comment-history"><h3>Card history</h3>{board.activity.filter((item) => item.cardId === card?.id).slice(0, 8).map((item) => <p key={item.id}><strong>{item.userName}</strong> {item.action}</p>)}</div>}
          {editingUsers.length > 0 && <p className="editing-indicator">{editingUsers.join(', ')} is editing this card.</p>}
          {card && canEdit && <label>Write a comment<textarea rows="2" value={comment} onChange={(event) => setComment(event.target.value)} /></label>}
          <footer className="dialog-actions">
            {card && canEdit && <button type="button" className="danger-link" onClick={() => onArchive(card.id)}>{card.archived ? 'Restore card' : 'Archive card'}</button>}
            {card && canEdit && <button type="button" className="danger-link" onClick={() => onDelete(card.id)}>Delete</button>}
            <span />
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            {card && canEdit && comment.trim() && <button type="button" className="secondary-button" onClick={async () => { await onComment(card.id, comment); setComment('') }}>Comment</button>}
            {canEdit && <button className="primary-button" disabled={busy}>{busy ? 'Saving…' : card ? 'Save changes' : 'Create card'}</button>}
          </footer>
        </form>
      </section>
    </div>
  )
}

function MembersDialog({ workspaceId, onClose, notify }) {
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    request(`/workspaces/${workspaceId}/members`).then((value) => active && setMembers(value)).catch((error) => active && notify(error.message)).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [workspaceId, notify])

  async function update(member, role) {
    try {
      await jsonRequest(`/workspaces/${workspaceId}/members/${member.id}`, 'PATCH', { role })
      setMembers((items) => items.map((item) => item.id === member.id ? { ...item, role } : item))
    } catch (error) { notify(error.message) }
  }

  async function remove(member) {
    if (!window.confirm(`Remove ${member.name}?`)) return
    try {
      await request(`/workspaces/${workspaceId}/members/${member.id}`, { method: 'DELETE' })
      setMembers((items) => items.filter((item) => item.id !== member.id))
    } catch (error) { notify(error.message) }
  }

  return <div className="dialog-scrim" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="members-dialog" role="dialog" aria-modal="true"><header className="dialog-heading"><div><p className="eyebrow">WORKSPACE ACCESS</p><h2>Manage members</h2></div><button className="icon-button" onClick={onClose}>×</button></header>{loading ? <p className="member-empty">Loading…</p> : <div className="member-list">{members.map((member) => <div className="member-row" key={member.id}><span className="profile-avatar">{member.name.slice(0, 2).toUpperCase()}</span><div className="member-details"><strong>{member.name}</strong><small>{member.email}</small></div>{member.role === 'Owner' ? <span className="member-owner">Owner</span> : <><select value={member.role} onChange={(event) => update(member, event.target.value)}><option>Admin</option><option>Member</option><option>Viewer</option></select><button className="remove-member" onClick={() => remove(member)}>×</button></>}</div>)}</div>}<footer className="dialog-actions"><span /><button className="secondary-button" onClick={onClose}>Done</button></footer></section></div>
}

function BoardView({ board, status, presence, canEdit, onEditCard, onNewCard, onMove, onMoveList, onAddList, onRenameList, onArchiveList, filters, setFilters, showArchived, setShowArchived }) {
  const visibleCards = board.cards.filter((card) => {
    if (!showArchived && card.archived) return false
    const query = filters.search.toLowerCase()
    if (query && !`${card.title} ${card.description} ${(card.labels || []).join(' ')}`.toLowerCase().includes(query)) return false
    if (filters.priority !== 'all' && card.priority !== filters.priority) return false
    if (filters.assignee !== 'all' && !(card.assignees || []).includes(filters.assignee)) return false
    if (filters.label !== 'all' && !(card.labels || []).includes(filters.label)) return false
    if (filters.due === 'overdue' && (!card.dueDate || card.dueDate >= new Date().toISOString().slice(0, 10))) return false
    if (filters.due === 'none' && card.dueDate) return false
    return true
  })
  const assignees = [...new Set(board.cards.flatMap((card) => card.assignees || []))]
  const labels = [...new Set(board.cards.flatMap((card) => card.labels || []))]
  return <>
    <div className="board-toolbar">
      <label className="search-field"><span>⌕</span><input aria-label="Search cards" placeholder="Search cards…" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} /></label>
      <select value={filters.priority} onChange={(event) => setFilters({ ...filters, priority: event.target.value })}><option value="all">All priorities</option><option value="high">High priority</option><option value="medium">Medium priority</option><option value="low">Low priority</option></select>
      <select value={filters.assignee} onChange={(event) => setFilters({ ...filters, assignee: event.target.value })}><option value="all">All assignees</option>{assignees.map((item) => <option key={item}>{item}</option>)}</select>
      <select value={filters.label} onChange={(event) => setFilters({ ...filters, label: event.target.value })}><option value="all">All labels</option>{labels.map((item) => <option key={item}>{item}</option>)}</select>
      <select value={filters.due} onChange={(event) => setFilters({ ...filters, due: event.target.value })}><option value="all">Any due date</option><option value="overdue">Overdue</option><option value="none">No due date</option></select>
      <button className="text-button" onClick={() => setShowArchived(!showArchived)}>{showArchived ? 'Hide archived' : 'Show archived'}</button>
      <div className="presence-list">{presence.slice(0, 4).map((person) => <span className="presence-avatar" key={person.id} title={person.name}>{person.name.slice(0, 2).toUpperCase()}</span>)}</div>
    </div>
    <div className="connection-notice" data-status={status}><span />{status === 'online' ? 'All changes synced' : status === 'syncing' ? 'Syncing changes…' : status === 'offline' ? 'Offline · changes saved locally' : 'Reconnecting…'}</div>
    <section className="board-lanes">
      {(board.lists || columns).filter((list) => showArchived || !list.archived).slice().sort((a, b) => a.position - b.position).map((list) => {
        const cards = visibleCards.filter((card) => card.status === list.id).sort((a, b) => a.position - b.position)
        return <section className="board-lane" key={list.id} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault()
          const listId = event.dataTransfer.getData('taskflow-list')
          if (listId) return onMoveList(listId, list.position)
          const cardId = event.dataTransfer.getData('taskflow-card')
          if (cardId) onMove(cardId, list.id, cards.length)
        }}>
          <header className="lane-heading"><span className="lane-drag" draggable={canEdit} onDragStart={(event) => event.dataTransfer.setData('taskflow-list', list.id)}>⠿</span><span className={`lane-dot lane-${list.id === 'todo' ? 'gray' : list.id === 'progress' ? 'blue' : list.id === 'review' ? 'amber' : 'green'}`} /><h2>{list.title}</h2><span className="lane-count">{cards.length}</span>{canEdit && <details className="lane-menu"><summary>···</summary><div><button onClick={() => onRenameList(list)}>Rename</button><button onClick={() => onArchiveList(list.id, !list.archived)}>{list.archived ? 'Restore' : 'Archive'}</button></div></details>}</header>
          <div className="lane-cards">{cards.map((card, index) => <article className={`board-card ${card.archived ? 'is-archived' : ''}`} key={card.id} draggable={canEdit && !card.archived} onDragStart={(event) => event.dataTransfer.setData('taskflow-card', card.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.stopPropagation(); const cardId = event.dataTransfer.getData('taskflow-card'); if (cardId) onMove(cardId, list.id, index) }} onClick={() => onEditCard(card)}>
            <div className="card-topline"><span className={`priority-mark ${card.priority}`}>{card.priority}</span><button className="card-more" onClick={(event) => { event.stopPropagation(); onEditCard(card) }}>↗</button></div><h3>{card.title}</h3>{card.description && <p>{card.description}</p>}<div className="card-labels">{(card.labels || []).map((label) => <span key={label}>{label}</span>)}</div><footer className="card-footer"><span>{card.dueDate ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(`${card.dueDate}T12:00:00`)) : 'No due date'}</span>{card.assignees?.length > 0 && <span className="assignee-count">{card.assignees.length > 1 ? `${card.assignees.length} people` : card.assignees[0]}</span>}</footer>
          </article>)}</div>
          {canEdit && <button className="add-card-button" onClick={() => onNewCard(list.id)}>＋ Add a card</button>}
        </section>
      })}{canEdit && <button className="add-list-button" onClick={onAddList}>＋ Add list</button>}
    </section>
  </>
}

function ActivityPanel({ board }) {
  return <section className="activity-feed"><header><h2>Board activity</h2><span>Latest updates</span></header>{(board.activity || []).slice(0, 12).map((item) => <article key={item.id}><span className="activity-avatar">{item.userName?.slice(0, 2).toUpperCase()}</span><p><strong>{item.userName}</strong> {item.action}{item.cardTitle && <> <b>{item.cardTitle}</b></>}<small>{new Date(item.createdAt).toLocaleString()}</small></p></article>)}{!board.activity?.length && <p className="member-empty">No activity yet.</p>}</section>
}

function applyOperation(board, operation) {
  if (!board) return board
  const next = structuredClone(board)
  if (operation.kind === 'create-card') next.cards.push({ ...operation.body, id: operation.cardId, comments: [], checklist: operation.body.checklist || [], archived: false })
  if (operation.kind === 'edit-card') Object.assign(next.cards.find((card) => card.id === operation.cardId) || {}, operation.body)
  if (operation.kind === 'move-card') {
    const card = next.cards.find((item) => item.id === operation.cardId)
    if (card) card.status = operation.body.status
  }
  if (operation.kind === 'archive-card') {
    const card = next.cards.find((item) => item.id === operation.cardId)
    if (card) card.archived = operation.body.archived
  }
  if (operation.kind === 'create-list') next.lists.push({ id: operation.listId, title: operation.body.title, position: next.lists.length, archived: false })
  return next
}

export default function App() {
  const [token, setTokenState] = useState(getToken)
  const [session, setSession] = useState(null)
  const [board, setBoard] = useState(null)
  const [workspaceId, setWorkspaceId] = useState('')
  const [boardId, setBoardId] = useState('')
  const [status, setStatus] = useState(navigator.onLine ? 'reconnecting' : 'offline')
  const [presence, setPresence] = useState([])
  const [cardEditors, setCardEditors] = useState({})
  const [dialog, setDialog] = useState(null)
  const [membersOpen, setMembersOpen] = useState(false)
  const [activityOpen, setActivityOpen] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [filters, setFilters] = useState({ search: '', priority: 'all', assignee: 'all', label: 'all', due: 'all' })
  const [notice, setNotice] = useState('')
  const [fatalError, setFatalError] = useState('')
  const boardRef = useRef(board)
  const socketRef = useRef(null)
  const queueKey = `taskflow:offline:${boardId}`

  useEffect(() => { boardRef.current = board }, [board])
  const notify = useCallback((message) => setNotice(message), [])
  useEffect(() => { if (!notice) return undefined; const timer = window.setTimeout(() => setNotice(''), 3500); return () => window.clearTimeout(timer) }, [notice])

  const saveSession = useCallback((value) => {
    setSession(value)
    setWorkspaceId(value.workspaces?.[0]?.id || '')
    setBoardId(value.boards?.[0]?.id || '')
  }, [])

  useEffect(() => {
    if (!token) return
    request('/auth/me').then(saveSession).catch((error) => {
      if (error.status === 401) { setToken(''); setTokenState('') }
      else setFatalError(error.message)
    })
  }, [token, saveSession])

  useEffect(() => {
    if (!token || !boardId) return
    request(`/boards/${boardId}`).then(setBoard).catch((error) => setFatalError(error.message))
  }, [token, boardId])

  useEffect(() => {
    if (!token || !session) return
    const inviteToken = new URLSearchParams(window.location.search).get('invite')
    if (!inviteToken) return
    request(`/workspaces/invitations/${encodeURIComponent(inviteToken)}/accept`, { method: 'POST' })
      .then(async (joined) => {
        const fresh = await request('/auth/me')
        saveSession(fresh)
        setWorkspaceId(joined.id)
        window.history.replaceState({}, '', window.location.pathname)
        notify(`Joined ${joined.name}.`)
      })
      .catch((error) => notify(error.message))
  }, [token, session, saveSession, notify])

  const syncQueue = useCallback(async () => {
    const queue = JSON.parse(localStorage.getItem(queueKey) || '[]')
    if (!queue.length) { setStatus('online'); return }
    setStatus('syncing')
    const pending = []
    for (const operation of queue) {
      try {
        const result = await jsonRequest(operation.path, operation.method, operation.body)
        if (result?.cards) setBoard(result)
      } catch (error) {
        if (!error.status) pending.push(operation)
        else {
          notify(`A saved change was rejected: ${error.message}`)
          if (error.status === 409) request(`/boards/${boardId}`).then(setBoard).catch(() => {})
        }
      }
    }
    localStorage.setItem(queueKey, JSON.stringify(pending))
    setStatus(pending.length ? 'offline' : 'online')
    if (!pending.length) notify('Offline changes synced.')
  }, [queueKey, boardId, notify])

  useEffect(() => {
    if (!token || !workspaceId) return undefined
    const socket = io(import.meta.env.VITE_API_URL || window.location.origin, { auth: { token } })
    socketRef.current = socket
    socket.on('connect', () => { socket.emit('workspace:join', workspaceId); if (boardId) socket.emit('board:join', boardId); syncQueue() })
    socket.on('disconnect', () => setStatus(navigator.onLine ? 'reconnecting' : 'offline'))
    socket.on('connect_error', (error) => { if (error.message === 'Unauthorized') { setToken(''); setTokenState('') } else setStatus('reconnecting') })
    socket.on('board:update', (incoming) => {
      const queue = JSON.parse(localStorage.getItem(queueKey) || '[]')
      setBoard(queue.reduce(applyOperation, incoming))
    })
    socket.on('board:presence', setPresence)
    socket.on('card:editing', ({ cardId, userName, editing }) => setCardEditors((current) => {
      const users = new Set(current[cardId] || [])
      if (editing) users.add(userName)
      else users.delete(userName)
      return { ...current, [cardId]: [...users] }
    }))
    socket.on('workspace:error', ({ error }) => notify(error))
    return () => { socket.disconnect(); socketRef.current = null }
  }, [token, workspaceId, boardId, queueKey, syncQueue, notify])

  useEffect(() => {
    const online = () => syncQueue()
    const offline = () => setStatus('offline')
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline) }
  }, [syncQueue])

  async function runOperation(operation) {
    if (!navigator.onLine || status === 'offline') {
      const queue = JSON.parse(localStorage.getItem(queueKey) || '[]')
      queue.push(operation)
      localStorage.setItem(queueKey, JSON.stringify(queue))
      setBoard((current) => applyOperation(current, operation))
      setStatus('offline')
      notify('Saved locally. It will sync when you reconnect.')
      return true
    }
    try {
      const result = await jsonRequest(operation.path, operation.method, operation.body)
      if (result?.cards) setBoard(result)
      return true
    } catch (error) {
      if (!error.status) {
        const queue = JSON.parse(localStorage.getItem(queueKey) || '[]')
        queue.push(operation)
        localStorage.setItem(queueKey, JSON.stringify(queue))
        setBoard((current) => applyOperation(current, operation))
        setStatus('offline')
        return true
      }
      notify(error.message)
      if (error.status === 409) request(`/boards/${boardId}`).then(setBoard).catch(() => {})
      return false
    }
  }

  async function saveCard(fields) {
    if (dialog?.card) return runOperation({ kind: 'edit-card', cardId: dialog.card.id, method: 'PATCH', path: `/boards/${boardId}/cards/${dialog.card.id}`, body: fields })
    const cardId = crypto.randomUUID()
    return runOperation({ kind: 'create-card', cardId, method: 'POST', path: `/boards/${boardId}/cards`, body: { id: cardId, ...fields } })
  }

  async function moveCard(cardId, statusId, position) {
    return runOperation({ kind: 'move-card', cardId, method: 'PATCH', path: `/boards/${boardId}/cards/${cardId}/move`, body: { status: statusId, position } })
  }

  async function archiveCard(cardId) {
    const card = board.cards.find((item) => item.id === cardId)
    const saved = await runOperation({ kind: 'archive-card', cardId, method: 'PATCH', path: `/boards/${boardId}/cards/${cardId}/archive`, body: { archived: !card.archived } })
    if (saved) setDialog(null)
  }

  async function deleteCard(cardId) {
    if (!window.confirm('Delete this card permanently?')) return
    try {
      setBoard(await request(`/boards/${boardId}/cards/${cardId}`, { method: 'DELETE' }))
      setDialog(null)
    } catch (error) { notify(error.message) }
  }

  async function handleComment(cardId, text) {
    try { setBoard(await jsonRequest(`/boards/${boardId}/cards/${cardId}/comments`, 'POST', { text })) } catch (error) { notify(error.message) }
  }

  async function createBoard() {
    const title = window.prompt('Name your board')
    if (!title?.trim()) return
    try {
      const created = await jsonRequest(`/boards/workspace/${workspaceId}`, 'POST', { title: title.trim() })
      setSession((current) => ({ ...current, boards: [...current.boards, { ...created, workspaceId }] }))
      setBoardId(created.id)
    } catch (error) { notify(error.message) }
  }

  async function renameBoard() {
    const title = window.prompt('Rename board', board?.title)
    if (!title?.trim()) return
    try { setBoard(await jsonRequest(`/boards/${boardId}`, 'PATCH', { title: title.trim() })) } catch (error) { notify(error.message) }
  }

  async function archiveBoard() {
    if (!board || !window.confirm(`Archive "${board.title}"?`)) return
    try {
      await request(`/boards/${boardId}`, { method: 'DELETE' })
      setSession((current) => ({ ...current, boards: current.boards.filter((item) => item.id !== boardId) }))
      setBoardId(activeBoards.find((item) => item.id !== boardId)?.id || '')
      setBoard(null)
    } catch (error) { notify(error.message) }
  }

  async function createWorkspace() {
    const name = window.prompt('Name your workspace')
    if (!name?.trim()) return
    try {
      const result = await jsonRequest('/workspaces', 'POST', { name: name.trim() })
      setSession((current) => ({ ...current, workspaces: [...current.workspaces, result.workspace], boards: [...current.boards, { ...result.board, workspaceId: result.workspace.id }] }))
      setWorkspaceId(result.workspace.id)
      setBoardId(result.board.id)
    } catch (error) { notify(error.message) }
  }

  async function inviteMember() {
    const email = window.prompt('Invite by email')
    if (email === null) return
    const role = window.prompt('Role: Admin, Member, or Viewer', 'Member') || 'Member'
    try {
      const invite = await jsonRequest(`/workspaces/${workspaceId}/invitations`, 'POST', { email, role })
      await navigator.clipboard?.writeText(invite.inviteUrl)
      notify('Invitation link copied.')
    } catch (error) { notify(error.message) }
  }

  const workspace = session?.workspaces?.find((item) => item.id === workspaceId)
  const canEdit = ['Owner', 'Admin', 'Member'].includes(workspace?.role)
  const activeBoards = session?.boards?.filter((item) => item.workspaceId === workspaceId) || []

  if (!token) return <AuthScreen onAuthenticated={(value) => { saveSession(value); setTokenState(value.token) }} />
  if (fatalError && !session) return <main className="error-screen"><h1>We couldn’t connect</h1><p>{fatalError}</p><button className="primary-button" onClick={() => window.location.reload()}>Try again</button></main>
  if (!session) return <main className="loading-screen">Opening your workspace…</main>

  return <div className="taskflow-app">
    <aside className="app-sidebar">
      <a className="app-brand" href="/" aria-label="Taskflow home"><span className="brand-mark">T</span><span>taskflow</span></a>
      <div className="workspace-picker-wrap"><span className="sidebar-caption">WORKSPACE</span><select value={workspaceId} onChange={(event) => { setWorkspaceId(event.target.value); setBoard(null); setBoardId(session.boards.find((item) => item.workspaceId === event.target.value)?.id || '') }}>{session.workspaces.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><button className="sidebar-subtle" onClick={createWorkspace}>＋ New workspace</button></div>
      <div className="sidebar-boards"><div className="sidebar-section-heading"><span className="sidebar-caption">YOUR BOARDS</span></div>{activeBoards.map((item) => <button key={item.id} className={`board-nav-item ${item.id === boardId ? 'active' : ''}`} onClick={() => setBoardId(item.id)}><span className="board-nav-icon">▦</span>{item.title}</button>)}{canEdit && <button className="sidebar-subtle" onClick={createBoard}>＋ Create a board</button>}</div>
      <div className="sidebar-bottom">{['Owner', 'Admin'].includes(workspace?.role) && <><button className="invite-button" onClick={inviteMember}>＋ Invite people</button><button className="manage-members-button" onClick={() => setMembersOpen(true)}>Manage members</button></>}<div className="profile-block"><span className="profile-avatar">{session.user.name.slice(0, 2).toUpperCase()}</span><div><strong>{session.user.name}</strong><small>{workspace?.role}</small></div><button className="signout-button" onClick={() => { setToken(''); setTokenState(''); setSession(null); setBoard(null) }}>↗</button></div></div>
    </aside>
    <main className="workspace-main">
      <header className="workspace-header"><div><div className="breadcrumb">{workspace?.name} <span>/</span> Board</div><h1>{board?.title || 'Your board'}{canEdit && board && <button className="rename-board" onClick={renameBoard}>✎</button>}</h1></div><div className="header-actions"><span className="role-pill">{workspace?.role}</span><button className="secondary-button header-secondary" onClick={() => setActivityOpen(!activityOpen)}>Activity</button>{canEdit && <button className="secondary-button header-secondary" onClick={archiveBoard}>Archive board</button>}{canEdit && <button className="primary-button new-card-top" onClick={() => setDialog({ listId: board?.lists?.find((item) => !item.archived)?.id || 'todo' })}>＋ New card</button>}</div></header>
      <div className="board-subheading"><p>Make things simple. Keep your team in sync.</p></div>
      {fatalError && <div className="inline-error">{fatalError}<button onClick={() => setFatalError('')}>Dismiss</button></div>}
      {board ? <BoardView board={board} status={status} presence={presence} canEdit={canEdit} onEditCard={(card) => { setDialog({ card }); if (canEdit) socketRef.current?.emit('card:editing', { boardId, cardId: card.id, editing: true }) }} onNewCard={(listId) => setDialog({ listId })} onMove={moveCard} onMoveList={async (listId, position) => { try { setBoard(await jsonRequest(`/boards/${boardId}/lists/${listId}`, 'PATCH', { position })) } catch (error) { notify(error.message) } }} onAddList={async () => { const title = window.prompt('Name your list'); if (!title?.trim()) return; try { setBoard(await jsonRequest(`/boards/${boardId}/lists`, 'POST', { title: title.trim() })) } catch (error) { notify(error.message) } }} onRenameList={async (list) => { const title = window.prompt('Rename list', list.title); if (!title?.trim()) return; try { setBoard(await jsonRequest(`/boards/${boardId}/lists/${list.id}`, 'PATCH', { title: title.trim() })) } catch (error) { notify(error.message) } }} onArchiveList={async (listId, archived) => { try { setBoard(await jsonRequest(`/boards/${boardId}/lists/${listId}`, 'PATCH', { archived })) } catch (error) { notify(error.message) } }} filters={filters} setFilters={setFilters} showArchived={showArchived} setShowArchived={setShowArchived} /> : <div className="board-loading">Loading board…</div>}
      {activityOpen && board && <ActivityPanel board={board} />}
    </main>
    <aside className="workspace-rail"><div className="rail-team"><div><span className="rail-eyebrow">YOUR TEAM</span><strong>{presence.length} viewing</strong></div></div><section className="rail-card progress-card"><div className="rail-card-heading"><span>Board progress</span><span>{board ? Math.round((board.cards.filter((card) => card.status === 'done' && !card.archived).length / Math.max(1, board.cards.filter((card) => !card.archived).length)) * 100) : 0}%</span></div><div className="progress-track"><span style={{ width: `${board ? Math.round((board.cards.filter((card) => card.status === 'done' && !card.archived).length / Math.max(1, board.cards.filter((card) => !card.archived).length)) * 100) : 0}%` }} /></div></section><div className="rail-sync" data-status={status}><span />{status === 'online' ? 'Everything is in sync' : status}</div></aside>
    {dialog && <CardDialog key={dialog.card?.id || dialog.listId} card={dialog.card} listId={dialog.listId} board={board} canEdit={canEdit} editingUsers={cardEditors[dialog.card?.id] || []} onClose={() => {
      if (dialog.card && canEdit) socketRef.current?.emit('card:editing', { boardId, cardId: dialog.card.id, editing: false })
      setDialog(null)
    }} onSave={saveCard} onComment={handleComment} onArchive={archiveCard} onDelete={deleteCard} />}
    {membersOpen && <MembersDialog workspaceId={workspaceId} onClose={() => setMembersOpen(false)} notify={notify} />}
    {notice && <div className="toast board-toast" role="status">{notice}</div>}
  </div>
}
