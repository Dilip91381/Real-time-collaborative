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

const today = new Date().toISOString().slice(0, 10)
const weekEnd = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE !== 'false'

const demoLists = [
  { id: 'todo', title: 'To Do', position: 0, archived: false },
  { id: 'progress', title: 'In Progress', position: 1, archived: false },
  { id: 'review', title: 'Review', position: 2, archived: false },
  { id: 'done', title: 'Done', position: 3, archived: false },
]

const demoBoard = {
  id: 'demo-board',
  workspaceId: 'demo-workspace',
  title: 'Make Things Simple',
  revision: 1,
  lists: demoLists,
  cards: [
    { id: 'demo-card-1', title: 'Mobile App Dashboard Redesign', description: 'Improve usability and visual clarity for the mobile dashboard.', status: 'todo', priority: 'high', labels: ['Design'], dueDate: '2026-12-12', assignees: ['JD'], position: 0, revision: 1, comments: [], checklist: [], archived: false },
    { id: 'demo-card-2', title: 'Implement Dark Mode Feature', description: 'Add a consistent dark mode across web and mobile.', status: 'todo', priority: 'medium', labels: ['Development'], dueDate: '2026-12-15', assignees: ['AK'], position: 1, revision: 1, comments: [], checklist: [], archived: false },
    { id: 'demo-card-3', title: 'Influencer Outreach Campaign', description: 'Build a focused list and start launch partnerships.', status: 'progress', priority: 'high', labels: ['Marketing'], dueDate: '2026-12-11', assignees: ['NP'], position: 0, revision: 1, comments: [], checklist: [], archived: false },
    { id: 'demo-card-4', title: 'Database Migration To Cloud', description: 'Plan and execute the migration with minimal downtime.', status: 'progress', priority: 'medium', labels: ['Development'], dueDate: '2026-12-14', assignees: ['RL'], position: 1, revision: 1, comments: [], checklist: [], archived: false },
    { id: 'demo-card-5', title: 'Project Healthcare App', description: 'Design a simple patient and provider workflow.', status: 'review', priority: 'medium', labels: ['Design'], dueDate: '2026-12-13', assignees: ['JD'], position: 0, revision: 1, comments: [], checklist: [], archived: false },
    { id: 'demo-card-6', title: 'Optimize Images For Web', description: 'Compress and optimize project assets.', status: 'done', priority: 'low', labels: ['Improvement'], dueDate: '2026-12-08', assignees: ['MS'], position: 0, revision: 1, comments: [], checklist: [], archived: false },
  ],
}

const demoSession = {
  user: { id: 'demo-user', name: 'Jordan Davis', email: 'demo@taskflow.local' },
  workspaces: [{ id: 'demo-workspace', name: 'G-Take / Publications', role: 'Owner' }],
  boards: [demoBoard],
}

const demoActivities = [
  { _id: 'demo-activity-1', actorId: 'demo-user', actorName: 'Jordan Davis', action: 'updated the dashboard redesign', createdAt: '2026-12-11T09:20:00.000Z' },
  { _id: 'demo-activity-2', actorId: 'demo-user', actorName: 'Alex Kim', action: 'moved a card to In Progress', createdAt: '2026-12-11T08:45:00.000Z' },
]

const demoNotifications = [
  { _id: 'demo-notification-1', message: 'You were assigned to "Mobile App Dashboard Redesign".', createdAt: '2026-12-11T09:10:00.000Z' },
]

const demoMembers = [
  { id: 'demo-user', name: 'Jordan Davis', email: 'demo@taskflow.local', role: 'Owner' },
  { id: 'demo-admin', name: 'Alex Kim', email: 'alex@taskflow.local', role: 'Admin' },
  { id: 'demo-member', name: 'Morgan Smith', email: 'morgan@taskflow.local', role: 'Member' },
  { id: 'demo-viewer', name: 'Riley Lee', email: 'riley@taskflow.local', role: 'Viewer' },
]

function boardPath(workspaceId, boardId, suffix = '') {
  return `/boards/${workspaceId}/${boardId}${suffix}`
}

function boardFrom(response) {
  return response?.board || response
}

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
      const endpoint = mode === 'register' ? 'signup' : 'login'
      const result = await jsonRequest(`/auth/${endpoint}`, 'POST', form)
      setToken(result.token)
      if (mode === 'login') {
        onAuthenticated({ ...await request('/auth/me'), token: result.token })
      } else {
        onAuthenticated(result)
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-layout">
        <div className="auth-story">
          <div className="auth-brand"><span className="brand-mark">G</span><strong>G-Task</strong></div>
          <div className="auth-story-copy">
            <p className="eyebrow">REAL-TIME TEAM WORKSPACE</p>
            <h1>Make work feel <span>simple.</span></h1>
            <p>Plan projects, move tasks, and keep every teammate in sync from one focused workspace.</p>
            <div className="auth-benefits"><span>✓ Live collaboration</span><span>✓ Secure workspace roles</span><span>✓ Offline-ready changes</span></div>
          </div>
          <div className="auth-preview" aria-hidden="true">
            <div className="preview-top"><span /><span /><span /><strong>Product launch</strong></div>
            <div className="preview-columns">
              <div><small>TO DO</small><i /><i /></div>
              <div><small>IN PROGRESS</small><i /><i /></div>
              <div><small>DONE</small><i /></div>
            </div>
          </div>
        </div>
        <div className="auth-form-panel">
          <form className="auth-card" onSubmit={submit}>
            <p className="eyebrow">{mode === 'login' ? 'WELCOME BACK' : 'START YOUR WORKSPACE'}</p>
            <h2>{mode === 'login' ? 'Sign in to G-Task' : 'Create your account'}</h2>
            <p className="auth-subtitle">{mode === 'login' ? 'Enter your details to continue to your workspace.' : 'Set up a workspace and invite your team in minutes.'}</p>
            {mode === 'register' && <>
              <label>Your name<input autoComplete="name" required minLength="2" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
              <label>Workspace name<input value={form.workspaceName} placeholder="e.g. Studio North" onChange={(event) => setForm({ ...form, workspaceName: event.target.value })} /></label>
            </>}
            <label>Email address<input type="email" autoComplete="email" required placeholder="you@company.com" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
            <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 10 : 1} placeholder="Enter your password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label>
            {mode === 'login' && <button className="demo-login-button" type="button" onClick={() => setForm({ ...form, email: 'owner@taskflow.demo', password: 'TaskflowDemo!2026' })}>Use demo account</button>}
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
            <p className="auth-switch">{mode === 'login' ? 'New to G-Task?' : 'Already have an account?'} <button type="button" onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p>
          </form>
        </div>
      </section>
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
      expectedRevision: card?.revision,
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
          {card?.comments?.length > 0 && <div className="comment-history"><h3>Comments</h3>{card.comments.map((item) => <p key={item.id}><strong>{item.authorName || 'Unknown user'}</strong> {item.body || item.text}</p>)}</div>}
          {(board?.activity || []).filter((item) => item.cardId === card?.id).length > 0 && <div className="comment-history"><h3>Card history</h3>{board.activity.filter((item) => item.cardId === card?.id).slice(0, 8).map((item) => <p key={item.id}><strong>{item.actorName}</strong> {item.action}</p>)}</div>}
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
  const [members, setMembers] = useState(DEMO_MODE ? demoMembers : [])
  const [loading, setLoading] = useState(!DEMO_MODE)
  useEffect(() => {
    let active = true
    if (DEMO_MODE) return () => { active = false }
    request(`/workspaces/${workspaceId}/members`).then((value) => active && setMembers(value.members || [])).catch((error) => active && notify(error.message)).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [workspaceId, notify])

  async function update(member, role) {
    if (DEMO_MODE) {
      setMembers((items) => items.map((item) => item.id === member.id ? { ...item, role } : item))
      return
    }
    try {
      await jsonRequest(`/workspaces/${workspaceId}/members/${member.id}`, 'PATCH', { role })
      setMembers((items) => items.map((item) => item.id === member.id ? { ...item, role } : item))
    } catch (error) { notify(error.message) }
  }

  async function remove(member) {
    if (!window.confirm(`Remove ${member.name}?`)) return
    if (DEMO_MODE) {
      setMembers((items) => items.filter((item) => item.id !== member.id))
      return
    }
    try {
      await request(`/workspaces/${workspaceId}/members/${member.id}`, { method: 'DELETE' })
      setMembers((items) => items.filter((item) => item.id !== member.id))
    } catch (error) { notify(error.message) }
  }

  return <div className="dialog-scrim" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="members-dialog" role="dialog" aria-modal="true"><header className="dialog-heading"><div><p className="eyebrow">WORKSPACE ACCESS</p><h2>Manage members</h2></div><button className="icon-button" onClick={onClose}>×</button></header>{loading ? <p className="member-empty">Loading…</p> : <div className="member-list">{members.map((member) => <div className="member-row" key={member.id}><span className="profile-avatar">{member.name.slice(0, 2).toUpperCase()}</span><div className="member-details"><strong>{member.name}</strong><small>{member.email}</small></div>{member.role === 'Owner' ? <span className="member-owner">Owner</span> : <><select value={member.role} onChange={(event) => update(member, event.target.value)}><option>Admin</option><option>Member</option><option>Viewer</option></select><button className="remove-member" onClick={() => remove(member)}>×</button></>}</div>)}</div>}<footer className="dialog-actions"><span /><button className="secondary-button" onClick={onClose}>Done</button></footer></section></div>
}

function BoardView({ board, status, presence, canEdit, onEditCard, onNewCard, onMove, onMoveList, onAddList, onRenameList, onArchiveList, onDeleteList, filters, setFilters, showArchived, setShowArchived }) {
  const visibleCards = board.cards.filter((card) => {
    if (!showArchived && card.archived) return false
    const query = filters.search.toLowerCase()
    if (query && !`${card.title} ${card.description} ${(card.labels || []).join(' ')}`.toLowerCase().includes(query)) return false
    if (filters.priority !== 'all' && card.priority !== filters.priority) return false
    if (filters.assignee !== 'all' && !(card.assignees || []).includes(filters.assignee)) return false
    if (filters.label !== 'all' && !(card.labels || []).includes(filters.label)) return false
    if (filters.due === 'overdue' && (!card.dueDate || card.dueDate >= today)) return false
    if (filters.due === 'none' && card.dueDate) return false
    if (filters.due === 'week' && (!card.dueDate || card.dueDate < today || card.dueDate > weekEnd)) return false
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
      <select value={filters.due} onChange={(event) => setFilters({ ...filters, due: event.target.value })}><option value="all">Any due date</option><option value="overdue">Overdue</option><option value="week">Due this week</option><option value="none">No due date</option></select>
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
          <header className="lane-heading"><span className="lane-drag" draggable={canEdit} onDragStart={(event) => event.dataTransfer.setData('taskflow-list', list.id)}>⠿</span><span className={`lane-dot lane-${list.id === 'todo' ? 'gray' : list.id === 'progress' ? 'blue' : list.id === 'review' ? 'amber' : 'green'}`} /><h2>{list.title}</h2><span className="lane-count">{cards.length}</span>{canEdit && <details className="lane-menu"><summary>···</summary><div><button onClick={() => onRenameList(list)}>Rename</button><button onClick={() => onArchiveList(list.id, !list.archived)}>{list.archived ? 'Restore' : 'Archive'}</button><button onClick={() => onDeleteList(list)}>Delete</button></div></details>}</header>
          <div className="lane-cards">{cards.map((card, index) => <article className={`board-card ${card.archived ? 'is-archived' : ''}`} key={card.id} draggable={canEdit && !card.archived} onDragStart={(event) => event.dataTransfer.setData('taskflow-card', card.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.stopPropagation(); const cardId = event.dataTransfer.getData('taskflow-card'); if (cardId) onMove(cardId, list.id, index) }} onClick={() => onEditCard(card)}>
            <div className="card-topline"><span className={`priority-mark ${card.priority}`}>{card.priority}</span><button className="card-more" onClick={(event) => { event.stopPropagation(); onEditCard(card) }}>↗</button></div><h3>{card.title}</h3>{card.description && <p>{card.description}</p>}<div className="card-labels">{(card.labels || []).map((label) => <span key={label}>{label}</span>)}</div><footer className="card-footer"><span>{card.dueDate ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(`${card.dueDate}T12:00:00`)) : 'No due date'}</span>{card.assignees?.length > 0 && <span className="assignee-count">{card.assignees.length > 1 ? `${card.assignees.length} people` : card.assignees[0]}</span>}</footer>
          </article>)}</div>
          {canEdit && <button className="add-card-button" onClick={() => onNewCard(list.id)}>＋ Add a card</button>}
        </section>
      })}{canEdit && <button className="add-list-button" onClick={onAddList}>＋ Add list</button>}
    </section>
  </>
}

function ActivityPanel({ activities, currentUserId, onUndo }) {
  return <section className="activity-feed"><header><h2>Board activity</h2><span>Latest updates</span></header>{activities.slice(0, 12).map((item) => <article key={item._id}><span className="activity-avatar">{item.actorName?.slice(0, 2).toUpperCase()}</span><p><strong>{item.actorName}</strong> {item.action}<small>{new Date(item.createdAt).toLocaleString()}</small></p>{item.actorId === currentUserId && !item.undoneAt && <button type="button" onClick={() => onUndo(item._id)}>Undo</button>}</article>)}{!activities.length && <p className="member-empty">No activity yet.</p>}</section>
}

function applyOperation(board, operation) {
  if (!board) return board
  const next = structuredClone(board)
  if (operation.kind === 'update-board') next.title = operation.body.title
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
  if (operation.kind === 'update-list') {
    const list = next.lists.find((item) => item.id === operation.listId)
    if (list) Object.assign(list, operation.body)
  }
  if (operation.kind === 'delete-list') next.lists = next.lists.filter((item) => item.id !== operation.listId)
  if (operation.kind === 'delete-card') next.cards = next.cards.filter((item) => item.id !== operation.cardId)
  if (operation.kind === 'comment-card') {
    const card = next.cards.find((item) => item.id === operation.cardId)
    if (card) card.comments.push({ id: operation.body.commentId, authorName: 'You', body: operation.body.body, createdAt: new Date().toISOString() })
  }
  return next
}

export default function App() {
  const [token, setTokenState] = useState(DEMO_MODE ? 'demo' : getToken)
  const [session, setSession] = useState(DEMO_MODE ? demoSession : null)
  const [board, setBoard] = useState(DEMO_MODE ? structuredClone(demoBoard) : null)
  const [workspaceId, setWorkspaceId] = useState(DEMO_MODE ? 'demo-workspace' : '')
  const [boardId, setBoardId] = useState(DEMO_MODE ? 'demo-board' : '')
  const [status, setStatus] = useState(DEMO_MODE ? 'online' : navigator.onLine ? 'reconnecting' : 'offline')
  const [presence, setPresence] = useState(DEMO_MODE ? [{ id: 'demo-user', name: 'Jordan Davis' }, { id: 'demo-admin', name: 'Alex Kim' }] : [])
  const [cardEditors, setCardEditors] = useState({})
  const [dialog, setDialog] = useState(null)
  const [membersOpen, setMembersOpen] = useState(false)
  const [activityOpen, setActivityOpen] = useState(false)
  const [activities, setActivities] = useState(DEMO_MODE ? demoActivities : [])
  const [notifications, setNotifications] = useState(DEMO_MODE ? demoNotifications : [])
  const [notificationsOpen, setNotificationsOpen] = useState(false)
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
    if (DEMO_MODE) return
    if (!token) return
    request('/auth/me').then(saveSession).catch((error) => {
      if (error.status === 401) { setToken(''); setTokenState('') }
      else setFatalError(error.message)
    })
  }, [token, saveSession])

  useEffect(() => {
    if (DEMO_MODE) return
    if (!token || !workspaceId || !boardId) return
    let active = true
    request(boardPath(workspaceId, boardId))
      .then((value) => { if (active) setBoard(boardFrom(value)) })
      .catch((error) => { if (active) setFatalError(error.message) })
    return () => { active = false }
  }, [token, workspaceId, boardId])

  useEffect(() => {
    if (DEMO_MODE) return
    if (!token) return
    request('/notifications').then((value) => setNotifications(value.notifications || [])).catch((error) => notify(error.message))
  }, [token, notify])

  useEffect(() => {
    if (DEMO_MODE) return
    if (!token || !workspaceId || !boardId) return
    request(boardPath(workspaceId, boardId, '/activity')).then((value) => setActivities(value.activities || [])).catch((error) => notify(error.message))
  }, [token, workspaceId, boardId, notify, board])

  useEffect(() => {
    if (DEMO_MODE) return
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
        const typeMap = {
          'create-card': 'card.create',
          'edit-card': 'card.update',
          'move-card': 'card.move',
          'archive-card': 'card.archive',
          'delete-card': 'card.delete',
          'create-list': 'list.create',
          'update-list': 'list.update',
          'delete-list': 'list.delete',
          'comment-card': 'card.comment',
          'update-board': 'board.update',
        }
        const replay = await jsonRequest('/offline/replay', 'POST', {
          operations: [{
            operationId: operation.operationId || crypto.randomUUID(),
            type: typeMap[operation.kind],
            payload: {
              workspaceId,
              boardId,
              cardId: operation.cardId,
              listId: operation.listId,
              ...operation.body,
            },
          }],
        })
        const result = replay.results[0]
        if (!result || result.status === 'conflict' || result.status === 'failed') {
          // Keep this operation and all later operations. Never silently discard
          // a user's offline work when the server rejects or conflicts with it.
          pending.push(operation, ...queue.slice(queue.indexOf(operation) + 1))
          notify(result?.error || 'An offline change could not be synced. Your change remains saved locally.')
          if (result?.status === 'conflict') {
            request(boardPath(workspaceId, boardId)).then((value) => setBoard(boardFrom(value))).catch(() => {})
          }
          break
        }
        const refreshed = await request(boardPath(workspaceId, boardId))
        setBoard(boardFrom(refreshed))
      } catch (error) {
        pending.push(operation, ...queue.slice(queue.indexOf(operation) + 1))
        notify(`A saved change is still waiting to sync: ${error.message}`)
        if (error.status === 409) request(boardPath(workspaceId, boardId)).then((value) => setBoard(boardFrom(value))).catch(() => {})
        break
      }
    }
    localStorage.setItem(queueKey, JSON.stringify(pending))
    setStatus(pending.length ? 'offline' : 'online')
    if (!pending.length) notify('Offline changes synced.')
  }, [queueKey, workspaceId, boardId, notify])

  useEffect(() => {
    if (DEMO_MODE) return
    if (!token || !workspaceId) return undefined
    const socket = io(import.meta.env.VITE_API_URL || window.location.origin, { auth: { token } })
    socketRef.current = socket
    socket.on('connect', () => {
      socket.emit('workspace:join', { workspaceId })
      if (boardId) socket.emit('board:join', { workspaceId, boardId })
      syncQueue()
    })
    socket.on('disconnect', () => setStatus(navigator.onLine ? 'reconnecting' : 'offline'))
    socket.on('connect_error', (error) => { if (error.message === 'Unauthorized') { setToken(''); setTokenState('') } else setStatus('reconnecting') })
    socket.on('board:updated', ({ board: incoming }) => {
      const queue = JSON.parse(localStorage.getItem(queueKey) || '[]')
      setBoard(queue.reduce(applyOperation, incoming))
    })
    socket.on('presence:update', ({ users }) => setPresence(users))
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
    if (DEMO_MODE) return
    const online = () => syncQueue()
    const offline = () => setStatus('offline')
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline) }
  }, [syncQueue])

  async function runOperation(operation) {
    if (DEMO_MODE) {
      setBoard((current) => applyOperation(current, operation))
      setStatus('online')
      notify('Demo change saved.')
      return true
    }
    const queuedOperation = { ...operation, operationId: operation.operationId || crypto.randomUUID() }
    if (!navigator.onLine || status === 'offline') {
      const queue = JSON.parse(localStorage.getItem(queueKey) || '[]')
      queue.push(queuedOperation)
      localStorage.setItem(queueKey, JSON.stringify(queue))
      setBoard((current) => applyOperation(current, queuedOperation))
      setStatus('offline')
      notify('Saved locally. It will sync when you reconnect.')
      return true
    }
    try {
      const result = await jsonRequest(queuedOperation.path, queuedOperation.method, queuedOperation.body)
      if (result?.board) setBoard(result.board)
      return true
    } catch (error) {
      if (!error.status) {
        const queue = JSON.parse(localStorage.getItem(queueKey) || '[]')
        queue.push(queuedOperation)
        localStorage.setItem(queueKey, JSON.stringify(queue))
        setBoard((current) => applyOperation(current, queuedOperation))
        setStatus('offline')
        return true
      }
      notify(error.message)
      if (error.status === 409) request(boardPath(workspaceId, boardId)).then(setBoard).catch(() => {})
      return false
    }
  }

  async function saveCard(fields) {
    if (dialog?.card) return runOperation({ kind: 'edit-card', cardId: dialog.card.id, method: 'PATCH', path: boardPath(workspaceId, boardId, `/cards/${dialog.card.id}`), body: { ...fields, cardRevision: dialog.card.revision, expectedRevision: board.revision } })
    const cardId = crypto.randomUUID()
    return runOperation({ kind: 'create-card', cardId, method: 'POST', path: boardPath(workspaceId, boardId, '/cards'), body: { id: cardId, ...fields, expectedRevision: board.revision } })
  }

  async function moveCard(cardId, statusId, position) {
    return runOperation({ kind: 'move-card', cardId, method: 'POST', path: boardPath(workspaceId, boardId, `/cards/${cardId}/move`), body: { status: statusId, index: position, expectedRevision: board.revision } })
  }

  async function archiveCard(cardId) {
    const card = board.cards.find((item) => item.id === cardId)
    const saved = await runOperation({ kind: 'archive-card', cardId, method: 'PATCH', path: boardPath(workspaceId, boardId, `/cards/${cardId}/archive`), body: { archived: !card.archived } })
    if (saved) setDialog(null)
  }

  async function deleteCard(cardId) {
    if (!window.confirm('Delete this card permanently?')) return
    const saved = await runOperation({ kind: 'delete-card', cardId, method: 'DELETE', path: boardPath(workspaceId, boardId, `/cards/${cardId}`), body: { expectedRevision: board.revision } })
    if (saved) setDialog(null)
  }

  async function handleComment(cardId, text) {
    const commentId = crypto.randomUUID()
    return runOperation({ kind: 'comment-card', cardId, method: 'POST', path: boardPath(workspaceId, boardId, `/cards/${cardId}/comments`), body: { commentId, body: text, expectedRevision: board.revision } })
  }

  async function createBoard() {
    const title = window.prompt('Name your board')
    if (!title?.trim()) return
    if (DEMO_MODE) {
      const id = crypto.randomUUID()
      const created = { id, workspaceId, title: title.trim(), revision: 1, lists: structuredClone(demoLists), cards: [] }
      setSession((current) => ({ ...current, boards: [...current.boards, created] }))
      setBoard(created)
      setBoardId(id)
      return
    }
    try {
      const created = boardFrom(await jsonRequest(`/boards/${workspaceId}`, 'POST', { title: title.trim() }))
      const board = { ...created, id: String(created.id || created._id), workspaceId }
      setSession((current) => ({ ...current, boards: [...current.boards, board] }))
      setBoardId(board.id)
    } catch (error) { notify(error.message) }
  }

  async function renameBoard() {
    const title = window.prompt('Rename board', board?.title)
    if (!title?.trim()) return
    await runOperation({ kind: 'update-board', method: 'PATCH', path: boardPath(workspaceId, boardId), body: { title: title.trim(), expectedRevision: board.revision } })
  }

  async function archiveBoard() {
    if (!board || !window.confirm(`Archive "${board.title}"?`)) return
    if (DEMO_MODE) {
      setSession((current) => ({ ...current, boards: current.boards.map((item) => item.id === boardId ? { ...item, archived: true } : item) }))
      setBoardId(activeBoards.find((item) => item.id !== boardId)?.id || '')
      setBoard(null)
      return
    }
    try {
      await request(boardPath(workspaceId, boardId, '/archive'), { method: 'POST' })
      setSession((current) => ({ ...current, boards: current.boards.map((item) => item.id === boardId ? { ...item, archived: true } : item) }))
      setBoardId(activeBoards.find((item) => item.id !== boardId)?.id || '')
      setBoard(null)
    } catch (error) { notify(error.message) }
  }

  async function deleteBoard() {
    if (!board || !window.confirm(`Delete "${board.title}" permanently?`)) return
    if (DEMO_MODE) {
      setSession((current) => ({ ...current, boards: current.boards.filter((item) => item.id !== boardId) }))
      setBoardId(activeBoards.find((item) => item.id !== boardId)?.id || '')
      setBoard(null)
      return
    }
    try {
      await request(boardPath(workspaceId, boardId), { method: 'DELETE' })
      setSession((current) => ({ ...current, boards: current.boards.filter((item) => item.id !== boardId) }))
      setBoardId(activeBoards.find((item) => item.id !== boardId)?.id || '')
      setBoard(null)
    } catch (error) { notify(error.message) }
  }

  async function restoreBoard(boardToRestore) {
    if (DEMO_MODE) {
      setSession((current) => ({ ...current, boards: current.boards.map((item) => item.id === boardToRestore.id ? { ...item, archived: false } : item) }))
      setBoardId(boardToRestore.id)
      setBoard(structuredClone(demoBoard))
      return
    }
    try {
      const restored = boardFrom(await request(boardPath(workspaceId, boardToRestore.id, '/restore'), { method: 'POST' }))
      setSession((current) => ({ ...current, boards: current.boards.map((item) => item.id === boardToRestore.id ? { ...item, archived: false } : item) }))
      setBoardId(boardToRestore.id)
      setBoard(restored)
    } catch (error) { notify(error.message) }
  }

  async function undoActivity(activityId) {
    if (DEMO_MODE) {
      setActivities((items) => items.map((item) => item._id === activityId ? { ...item, undoneAt: new Date().toISOString() } : item))
      return
    }
    try {
      setBoard(boardFrom(await jsonRequest(boardPath(workspaceId, boardId, `/activity/${activityId}/undo`), 'POST', {})))
      setActivities((items) => items.map((item) => item._id === activityId ? { ...item, undoneAt: new Date().toISOString() } : item))
    } catch (error) { notify(error.message) }
  }

  async function markNotification(notificationId) {
    if (DEMO_MODE) {
      setNotifications((items) => items.map((item) => item._id === notificationId ? { ...item, readAt: new Date().toISOString() } : item))
      return
    }

    try {
      await request(`/notifications/${notificationId}/read`, { method: 'PATCH' })
      setNotifications((items) => items.map((item) => item._id === notificationId ? { ...item, readAt: new Date().toISOString() } : item))
    } catch (error) { notify(error.message) }
  }

  function logout() {
    if (DEMO_MODE) {
      setSession(demoSession)
      setBoard(structuredClone(demoBoard))
      setWorkspaceId('demo-workspace')
      setBoardId('demo-board')
      notify('Demo workspace restored.')
      return
    }
    setToken('')
    setTokenState('')
    setSession(null)
    setBoard(null)
  }

  async function createWorkspace() {
    const name = window.prompt('Name your workspace')
    if (!name?.trim()) return
    if (DEMO_MODE) {
      const workspaceId = crypto.randomUUID()
      const boardId = crypto.randomUUID()
      const workspace = { id: workspaceId, name, role: 'Owner' }
      const board = { id: boardId, workspaceId, title: 'My board', revision: 1, lists: structuredClone(demoLists), cards: [] }
      setSession((current) => ({ ...current, workspaces: [...current.workspaces, workspace], boards: [...current.boards, board] }))
      setWorkspaceId(workspaceId)
      setBoardId(boardId)
      setBoard(board)
      return
    }
    try {
      const result = await jsonRequest('/workspaces', 'POST', { name: name.trim() })
      const workspace = { ...result.workspace, id: String(result.workspace.id || result.workspace._id) }
      const board = { ...result.board, id: String(result.board.id || result.board._id), workspaceId: workspace.id }
      setSession((current) => ({ ...current, workspaces: [...current.workspaces, workspace], boards: [...current.boards, board] }))
      setWorkspaceId(workspace.id)
      setBoardId(board.id)
    } catch (error) { notify(error.message) }
  }

  async function inviteMember() {
    const email = window.prompt('Invite by email')
    if (email === null) return
    const role = window.prompt('Role: Admin, Member, or Viewer', 'Member') || 'Member'
    if (DEMO_MODE) {
      notify('Demo invitation link copied.')
      return
    }
    try {
      const invite = await jsonRequest(`/workspaces/${workspaceId}/invitations`, 'POST', { email, role })
      await navigator.clipboard?.writeText(`${window.location.origin}${invite.inviteLink}`)
      notify('Invitation link copied.')
    } catch (error) { notify(error.message) }
  }

  const workspace = session?.workspaces?.find((item) => item.id === workspaceId)
  const canEdit = ['Owner', 'Admin', 'Member'].includes(workspace?.role)
  const activeBoards = session?.boards?.filter((item) => item.workspaceId === workspaceId && !item.archived) || []
  const archivedBoards = session?.boards?.filter((item) => item.workspaceId === workspaceId && item.archived) || []

  if (!token) return <AuthScreen onAuthenticated={(value) => { saveSession(value); setTokenState(value.token) }} />
  if (fatalError && !session) return <main className="error-screen"><h1>We couldn’t connect</h1><p>{fatalError}</p><button className="primary-button" onClick={() => window.location.reload()}>Try again</button></main>
  if (!session) return <main className="loading-screen">Opening your workspace…</main>

  return <div className="taskflow-app">
    <aside className="app-sidebar">
      <a className="app-brand" href="/" aria-label="Taskflow home"><span className="brand-mark">G</span><span>G-Task</span></a>
      <div className="workspace-picker-wrap"><span className="sidebar-caption">WORKSPACE</span><select value={workspaceId} onChange={(event) => { setWorkspaceId(event.target.value); setBoard(null); setBoardId(session.boards.find((item) => item.workspaceId === event.target.value)?.id || '') }}>{session.workspaces.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><button className="sidebar-subtle" onClick={createWorkspace}>＋ New workspace</button></div>
      <div className="sidebar-boards"><div className="sidebar-section-heading"><span className="sidebar-caption">YOUR BOARDS</span></div>{activeBoards.map((item) => <button key={item.id} className={`board-nav-item ${item.id === boardId ? 'active' : ''}`} onClick={() => setBoardId(item.id)}><span className="board-nav-icon">▦</span>{item.title}</button>)}{archivedBoards.map((item) => <div className="archived-board-row" key={item.id}><span>{item.title}</span><button onClick={() => restoreBoard(item)}>Restore</button></div>)}{canEdit && <button className="sidebar-subtle" onClick={createBoard}>＋ Create a board</button>}</div>
      <div className="sidebar-bottom">{['Owner', 'Admin'].includes(workspace?.role) && <><button className="invite-button" onClick={inviteMember}>＋ Invite people</button><button className="manage-members-button" onClick={() => setMembersOpen(true)}>Manage members</button></>}<div className="profile-block"><span className="profile-avatar">{session.user.name.slice(0, 2).toUpperCase()}</span><div><strong>{session.user.name}</strong><small>{workspace?.role}</small></div><button className="signout-button" aria-label="Sign out" onClick={logout}>↗</button></div></div>
    </aside>
    <main className="workspace-main">
      <header className="workspace-header"><div><div className="breadcrumb">{workspace?.name} <span>/</span> Board</div><h1>{board?.title || 'Make Things Simple'}{canEdit && board && <button className="rename-board" onClick={renameBoard}>✎</button>}</h1></div><div className="header-actions"><span className="role-pill">{workspace?.role}</span><button className="secondary-button header-secondary" onClick={() => setNotificationsOpen(!notificationsOpen)}>Notifications ({notifications.filter((item) => !item.readAt).length})</button><button className="secondary-button header-secondary" onClick={() => setActivityOpen(!activityOpen)}>Activity</button>{canEdit && <button className="secondary-button header-secondary" onClick={archiveBoard}>Archive board</button>}{canEdit && <button className="secondary-button header-secondary" onClick={deleteBoard}>Delete board</button>}<button className="secondary-button header-signout" onClick={logout}>Sign out</button>{canEdit && <button className="primary-button new-card-top" onClick={() => setDialog({ listId: board?.lists?.find((item) => !item.archived)?.id || 'todo' })}>＋ New card</button>}</div></header>
      <div className="board-subheading"><p>Manage your task workspace with a clear overview of work, priorities, and team progress.</p></div>
      {fatalError && <div className="inline-error">{fatalError}<button onClick={() => setFatalError('')}>Dismiss</button></div>}
      {board ? <BoardView
        board={board}
        status={status}
        presence={presence}
        canEdit={canEdit}
        onEditCard={(card) => {
          setDialog({ card })
          if (canEdit) socketRef.current?.emit('card:editing', { boardId, cardId: card.id, editing: true })
        }}
        onNewCard={(listId) => setDialog({ listId })}
        onMove={moveCard}
        onMoveList={(listId, position) => runOperation({ kind: 'update-list', listId, method: 'PATCH', path: boardPath(workspaceId, boardId, `/lists/${listId}`), body: { position, expectedRevision: board.revision } })}
        onAddList={async () => {
          const title = window.prompt('Name your list')
          if (!title?.trim()) return
          await runOperation({ kind: 'create-list', listId: crypto.randomUUID(), method: 'POST', path: boardPath(workspaceId, boardId, '/lists'), body: { title: title.trim(), expectedRevision: board.revision } })
        }}
        onRenameList={async (list) => {
          const title = window.prompt('Rename list', list.title)
          if (!title?.trim()) return
          await runOperation({ kind: 'update-list', listId: list.id, method: 'PATCH', path: boardPath(workspaceId, boardId, `/lists/${list.id}`), body: { title: title.trim(), expectedRevision: board.revision } })
        }}
        onArchiveList={async (listId, archived) => {
          await runOperation({ kind: 'update-list', listId, method: 'PATCH', path: boardPath(workspaceId, boardId, `/lists/${listId}`), body: { archived, expectedRevision: board.revision } })
        }}
        onDeleteList={async (list) => {
          if (!window.confirm(`Delete "${list.title}"?`)) return
          await runOperation({ kind: 'delete-list', listId: list.id, method: 'DELETE', path: boardPath(workspaceId, boardId, `/lists/${list.id}`), body: { expectedRevision: board.revision } })
        }}
        filters={filters}
        setFilters={setFilters}
        showArchived={showArchived}
        setShowArchived={setShowArchived}
      /> : <div className="board-loading">Loading board…</div>}
      {notificationsOpen && <section className="notification-panel"><header><h2>Notifications</h2><button onClick={() => setNotificationsOpen(false)}>×</button></header>{notifications.map((item) => <button className={item.readAt ? 'read' : ''} key={item._id} onClick={() => markNotification(item._id)}><strong>{item.message}</strong><small>{new Date(item.createdAt).toLocaleString()}</small></button>)}{!notifications.length && <p>No notifications yet.</p>}</section>}
      {activityOpen && board && <ActivityPanel activities={activities} currentUserId={session.user.id} onUndo={undoActivity} />}
    </main>
    <aside className="workspace-rail">
      <div className="rail-team"><div><span className="rail-eyebrow">YOUR TEAM</span><strong>{presence.length || 4} viewing</strong></div><div className="rail-avatars"><span className="rail-avatar">JD</span><span className="rail-avatar">AK</span><span className="rail-avatar">MS</span><span className="rail-avatar rail-avatar-more">+2</span></div></div>
      <section className="rail-card today-note"><div className="rail-card-heading"><span>Today note</span><button aria-label="More note options">•••</button></div><p>Join the team meeting and review the next sprint priorities.</p><div className="note-meta"><span>Today</span><span>10:30 AM</span></div></section>
      <section className="rail-card progress-card"><div className="rail-card-heading"><span>Board progress</span><span>{board ? Math.round((board.cards.filter((card) => card.status === 'done' && !card.archived).length / Math.max(1, board.cards.filter((card) => !card.archived).length)) * 100) : 0}%</span></div><div className="progress-track"><span style={{ width: `${board ? Math.round((board.cards.filter((card) => card.status === 'done' && !card.archived).length / Math.max(1, board.cards.filter((card) => !card.archived).length)) * 100) : 0}%` }} /></div><p>Keep the momentum going. Complete the next high-priority task.</p></section>
      <section className="rail-card files-card"><div className="rail-card-heading"><span>My files</span><button aria-label="More file options">•••</button></div><div className="file-preview"><span>PDF</span><div><strong>Project brief</strong><small>Updated today</small></div></div><div className="file-actions"><button>PDF</button><button>DOC</button><button>FIG</button><button>ZIP</button></div></section>
      <section className="rail-card rail-activity-card"><div className="rail-card-heading"><span>Activity</span><span className="rail-activity-count">{activities.length}</span></div><div className="rail-activity-list">{activities.slice(0, 3).map((item) => <div className="rail-activity-item" key={item._id}><span className="rail-activity-avatar">{item.actorName?.slice(0, 2).toUpperCase()}</span><div><p><strong>{item.actorName}</strong> {item.action}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div></div>)}{!activities.length && <p className="rail-empty">Team updates will appear here.</p>}</div></section>
      <div className="rail-sync" data-status={status}><span />{status === 'online' ? 'Everything is in sync' : status}</div>
    </aside>
    {dialog && <CardDialog key={dialog.card?.id || dialog.listId} card={dialog.card} listId={dialog.listId} board={board} canEdit={canEdit} editingUsers={cardEditors[dialog.card?.id] || []} onClose={() => {
      if (dialog.card && canEdit) socketRef.current?.emit('card:editing', { boardId, cardId: dialog.card.id, editing: false })
      setDialog(null)
    }} onSave={saveCard} onComment={handleComment} onArchive={archiveCard} onDelete={deleteCard} />}
    {membersOpen && <MembersDialog workspaceId={workspaceId} onClose={() => setMembersOpen(false)} notify={notify} />}
    {notice && <div className="toast board-toast" role="status">{notice}</div>}
  </div>
}
