import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { addComment, archiveBoard, createBoard, createInvite, createList, createWorkspace, getBoard, getBoards, getWorkspaceMembers, removeWorkspaceMember, renameBoard, restoreBoard, undoBoardAction, updateList, updateMemberRole } from './api/boards'
import { getWorkspaceMessages, sendWorkspaceMessage } from './api/chat'
import { getToken, jsonRequest, request, setToken } from './api/client'
import { applyOfflineOperation, enqueueOfflineOperation, readOfflineQueue, replayOfflineQueue, writeOfflineQueue } from './api/offline'
import './App.css'
import './board.css'

const columns = [
  { id: 'todo', title: 'To do' },
  { id: 'progress', title: 'In progress' },
  { id: 'review', title: 'In review' },
  { id: 'done', title: 'Done' },
]

function mergeChatMessages(current, incoming) {
  const messages = new Map(current.map((message) => [message.id, message]))
  for (const message of incoming) messages.set(message.id, message)
  return [...messages.values()]
    .sort((first, second) => new Date(first.createdAt) - new Date(second.createdAt))
    .slice(-50)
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
        <p className="auth-subtitle">A calmer place for your team to plan, track, and ship.</p>
        {mode === 'register' && (
          <>
            <label>Your name<input autoComplete="name" required minLength="2" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
            <label>Workspace name<input value={form.workspaceName} placeholder="e.g. Studio North" onChange={(event) => setForm({ ...form, workspaceName: event.target.value })} /></label>
          </>
        )}
        <label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
        <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 10 : 1} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />{mode === 'register' && <small>Use at least 10 characters.</small>}</label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <p className="auth-switch">{mode === 'login' ? 'New to Taskflow?' : 'Already have an account?'} <button type="button" onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p>
      </form>
    </main>
  )
}

function CardDialog({ card, history = [], onClose, onSave, onComment, onArchive, canEdit, editingUsers = [] }) {
  const [form, setForm] = useState(() => ({
    title: card?.title || '',
    description: card?.description || '',
    priority: card?.priority || 'medium',
    category: card?.category || 'General',
    dueDate: card?.dueDate || '',
    assignees: (card?.assignees || []).join(', '),
    labels: (card?.labels || []).join(', '),
  }))
  const [checklist, setChecklist] = useState(card?.checklist || [])
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (!form.title.trim()) return
    setSaving(true)
    const saved = await onSave({
      ...form,
      assignees: form.assignees.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean),
      labels: form.labels.split(',').map((item) => item.trim()).filter(Boolean),
      checklist,
    })
    setSaving(false)
    if (saved) onClose()
  }

  return (
    <div className="dialog-scrim" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="card-dialog" role="dialog" aria-modal="true" aria-labelledby="card-dialog-title">
        <header className="dialog-heading">
          <div><p className="eyebrow">{card ? 'CARD DETAILS' : 'NEW CARD'}</p><h2 id="card-dialog-title">{card ? 'Shape the next step' : 'Add to the board'}</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog">×</button>
        </header>
        <form onSubmit={submit}>
          <label>Title<input autoFocus disabled={!canEdit} required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
          <label>Description<textarea disabled={!canEdit} rows="4" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Add a little context…" /></label>
          <div className="form-grid">
            <label>Priority<select disabled={!canEdit} value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
            <label>Due date<input disabled={!canEdit} type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></label>
          </div>
          <label>Assignees <small>Separate emails with commas</small><input disabled={!canEdit} value={form.assignees} onChange={(event) => setForm({ ...form, assignees: event.target.value })} placeholder="name@example.com" /></label>
          <label>Labels <small>Separate labels with commas</small><input disabled={!canEdit} value={form.labels} onChange={(event) => setForm({ ...form, labels: event.target.value })} placeholder="Design, Release" /></label>
          <div className="checklist-editor"><div><strong>Checklist</strong>{canEdit && <button type="button" onClick={() => setChecklist((current) => [...current, { id: crypto.randomUUID(), text: '', done: false }])}>＋ Add item</button>}</div>{checklist.map((item, index) => <label className="checklist-item" key={item.id}><input type="checkbox" disabled={!canEdit} checked={item.done} onChange={(event) => setChecklist((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, done: event.target.checked } : entry))} /><input disabled={!canEdit} value={item.text} placeholder="Checklist item" onChange={(event) => setChecklist((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, text: event.target.value } : entry))} /><button type="button" disabled={!canEdit} aria-label="Remove checklist item" onClick={() => setChecklist((current) => current.filter((_, itemIndex) => itemIndex !== index))}>×</button></label>)}</div>
          {editingUsers.length > 0 && <p className="editing-indicator">{editingUsers.join(', ')} {editingUsers.length === 1 ? 'is' : 'are'} also editing this card.</p>}
          {card?.comments?.length > 0 && <div className="comment-history"><h3>Comments</h3>{card.comments.map((item) => <p key={item.id}><strong>{item.userName}</strong> {item.text}</p>)}</div>}
          {history.length > 0 && <div className="comment-history"><h3>Card history</h3>{history.slice(0, 6).map((item) => <p key={item.id}><strong>{item.userName}</strong> {item.action} <small>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(item.createdAt))}</small></p>)}</div>}
          {card && canEdit && <label>Write a comment<textarea rows="2" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Share an update…" /></label>}
          <footer className="dialog-actions">
            {card && canEdit && <button type="button" className="danger-link" onClick={() => onArchive(card.id, card.archived)}>{card.archived ? 'Restore card' : 'Archive card'}</button>}
            <span />
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            {card && canEdit && comment.trim() && <button type="button" className="secondary-button" onClick={async () => { await onComment(card.id, comment); setComment('') }}>Comment</button>}
            {canEdit && <button className="primary-button" disabled={saving}>{saving ? 'Saving…' : card ? 'Save changes' : 'Create card'}</button>}
          </footer>
        </form>
      </section>
    </div>
  )
}

function MembersDialog({ workspaceId, onClose, notify }) {
  const [members, setMembers] = useState([])
  const [error, setError] = useState('')
  const [loadingMembers, setLoadingMembers] = useState(true)

  useEffect(() => {
    let active = true
    getWorkspaceMembers(workspaceId).then((value) => {
      if (active) setMembers(value)
    }).catch((requestError) => {
      if (active) setError(requestError.message)
    }).finally(() => {
      if (active) setLoadingMembers(false)
    })
    return () => { active = false }
  }, [workspaceId])

  async function changeRole(member, role) {
    try {
      await updateMemberRole(workspaceId, member.id, role)
      setMembers((current) => current.map((item) => item.id === member.id ? { ...item, role } : item))
      notify(`${member.name} is now a ${role}.`)
    } catch (requestError) {
      notify(requestError.message)
    }
  }

  async function remove(member) {
    if (!window.confirm(`Remove ${member.name} from this workspace?`)) return
    try {
      await removeWorkspaceMember(workspaceId, member.id)
      setMembers((current) => current.filter((item) => item.id !== member.id))
      notify(`${member.name} was removed.`)
    } catch (requestError) {
      notify(requestError.message)
    }
  }

  return (
    <div className="dialog-scrim" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="members-dialog" role="dialog" aria-modal="true" aria-labelledby="members-title">
        <header className="dialog-heading"><div><p className="eyebrow">WORKSPACE ACCESS</p><h2 id="members-title">Manage members</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog">×</button></header>
        {loadingMembers && <p className="member-empty">Loading members…</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="member-list">{members.map((member) => (
          <div className="member-row" key={member.id}>
            <span className="profile-avatar">{member.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>
            <div className="member-details"><strong>{member.name}</strong><small>{member.email}</small></div>
            {member.role === 'Owner' ? <span className="member-owner">Owner</span> : <>
              <select aria-label={`Role for ${member.name}`} value={member.role} onChange={(event) => changeRole(member, event.target.value)}>
                <option>Admin</option><option>Member</option><option>Viewer</option>
              </select>
              <button className="remove-member" aria-label={`Remove ${member.name}`} onClick={() => remove(member)}>×</button>
            </>}
          </div>
        ))}</div>
        <footer className="dialog-actions"><span /><button className="secondary-button" onClick={onClose}>Done</button></footer>
      </section>
    </div>
  )
}

function BoardView({ board, status, presence, canEdit, onNewCard, onEditCard, onMove, onMoveList, onAddList, onRenameList, onArchiveList, search, onSearch, priority, onPriority, assignee, onAssignee, label, onLabel, dueFilter, onDueFilter, showArchived, onShowArchived }) {
  const lists = (board?.lists || columns).filter((list) => showArchived || !list.archived).slice().sort((a, b) => a.position - b.position)
  const visibleCards = (board?.cards || []).filter((card) => {
    if (!showArchived && card.archived) return false
    const query = search.trim().toLowerCase()
    if (query && !`${card.title} ${card.description} ${(card.labels || []).join(' ')}`.toLowerCase().includes(query)) return false
    if (priority !== 'all' && card.priority !== priority) return false
    if (assignee !== 'all' && !(card.assignees || []).includes(assignee)) return false
    if (label !== 'all' && !(card.labels || []).includes(label)) return false
    if (dueFilter === 'overdue' && (!card.dueDate || card.dueDate >= new Date().toISOString().slice(0, 10))) return false
    if (dueFilter === 'week') {
      if (!card.dueDate) return false
      const days = (new Date(`${card.dueDate}T00:00:00`) - new Date(new Date().toDateString())) / 86400000
      if (days < 0 || days > 7) return false
    }
    if (dueFilter === 'none' && card.dueDate) return false
    return true
  })

  return (
    <>
      <div className="board-toolbar">
        <label className="search-field"><span>⌕</span><input aria-label="Search cards" placeholder="Search cards…" value={search} onChange={(event) => onSearch(event.target.value)} /></label>
        <select aria-label="Filter by priority" value={priority} onChange={(event) => onPriority(event.target.value)}><option value="all">All priorities</option><option value="high">High priority</option><option value="medium">Medium priority</option><option value="low">Low priority</option></select>
        <select aria-label="Filter by assignee" value={assignee} onChange={(event) => onAssignee(event.target.value)}><option value="all">All assignees</option>{[...new Set((board.cards || []).flatMap((card) => card.assignees || []))].map((email) => <option key={email} value={email}>{email}</option>)}</select>
        <select aria-label="Filter by label" value={label} onChange={(event) => onLabel(event.target.value)}><option value="all">All labels</option>{[...new Set((board.cards || []).flatMap((card) => card.labels || []))].map((item) => <option key={item} value={item}>{item}</option>)}</select>
        <select aria-label="Filter by due date" value={dueFilter} onChange={(event) => onDueFilter(event.target.value)}><option value="all">Any due date</option><option value="overdue">Overdue</option><option value="week">Due this week</option><option value="none">No due date</option></select>
        <button className="text-button" onClick={onShowArchived}>{showArchived ? 'Hide archived' : 'Show archived'}</button>
        <div className="presence-list" aria-label="People viewing this board">{presence.slice(0, 4).map((person) => <span className="presence-avatar" key={person.id} title={person.name}>{person.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>)}{presence.length > 4 && <span className="presence-more">+{presence.length - 4}</span>}</div>
      </div>
      <div className="connection-notice" data-status={status}><span />{status === 'online' ? 'All changes synced' : status === 'syncing' ? 'Syncing your changes…' : status === 'offline' ? 'Offline · changes saved on this device' : 'Reconnecting…'}</div>
      <section className="board-lanes" aria-label="Collaborative task board">
        {lists.map((list) => {
          const cards = visibleCards.filter((card) => card.status === list.id).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
          return (
            <section className="board-lane" key={list.id} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const draggedList = event.dataTransfer.getData('application/taskflow-list'); if (draggedList) { onMoveList(draggedList, list.position); return } const data = event.dataTransfer.getData('application/taskflow-card'); if (data) onMove(data, list.id, cards.length) }}>
              <header className="lane-heading">
                <span className="lane-drag" draggable={canEdit} onDragStart={(event) => event.dataTransfer.setData('application/taskflow-list', list.id)} aria-label="Drag to reorder list">⠿</span>
                <span className={`lane-dot lane-${list.id === 'todo' ? 'gray' : list.id === 'progress' ? 'blue' : list.id === 'review' ? 'amber' : 'green'}`} />
                <h2>{list.title}</h2><span className="lane-count">{cards.length}</span>
                {canEdit && <details className="lane-menu"><summary aria-label={`${list.title} options`}>···</summary><div><button onClick={() => onRenameList(list)}>Rename</button><button onClick={() => onArchiveList(list.id, !list.archived)}>{list.archived ? 'Restore' : 'Archive'}</button></div></details>}
              </header>
              <div className="lane-cards">
                {cards.map((card, index) => (
                  <article className={`board-card ${card.archived ? 'is-archived' : ''}`} key={card.id} draggable={canEdit && !card.archived} onDragStart={(event) => event.dataTransfer.setData('application/taskflow-card', card.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.stopPropagation(); const id = event.dataTransfer.getData('application/taskflow-card'); if (id) onMove(id, list.id, index) }} onClick={() => onEditCard(card)}>
                    <div className="card-topline"><span className={`priority-mark ${card.priority}`}>{card.priority}</span><button className="card-more" aria-label={`Open ${card.title}`} onClick={(event) => { event.stopPropagation(); onEditCard(card) }}>↗</button></div>
                    <h3>{card.title}</h3>
                    {card.description && <p>{card.description}</p>}
                    {card.labels?.length > 0 && <div className="card-labels">{card.labels.map((label) => <span key={label}>{label}</span>)}</div>}
                    <footer className="card-footer">
                      <span className={card.dueDate && card.dueDate < new Date().toISOString().slice(0, 10) && !card.archived ? 'due-overdue' : ''}>{card.dueDate ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(`${card.dueDate}T12:00:00`)) : 'No due date'}</span>
                      <span>{card.comments?.length ? `☷ ${card.comments.length}` : ''}</span>
                      {card.assignees?.length > 0 && <span className="assignee-count" title={card.assignees.join(', ')}>{card.assignees.length > 1 ? `${card.assignees.length} people` : card.assignees[0].split('@')[0]}</span>}
                    </footer>
                  </article>
                ))}
                {cards.length === 0 && <p className="lane-empty">Nothing here yet</p>}
              </div>
              {canEdit && <button className="add-card-button" onClick={() => onNewCard(list.id)}>＋ Add a card</button>}
            </section>
          )
        })}
        {canEdit && <button className="add-list-button" onClick={onAddList}>＋ Add list</button>}
      </section>
    </>
  )
}

function WorkspaceRail({ board, status, presence }) {
  const cards = (board?.cards || []).filter((card) => !card.archived)
  const completedCards = cards.filter((card) => card.status === 'done').length
  const completion = cards.length ? Math.round((completedCards / cards.length) * 100) : 0
  const today = new Date().toISOString().slice(0, 10)
  const upcomingCards = cards
    .filter((card) => card.dueDate && card.dueDate >= today)
    .sort((first, second) => first.dueDate.localeCompare(second.dueDate))
    .slice(0, 3)
  const recentActivity = (board?.activity || []).slice(0, 4)

  return (
    <aside className="workspace-rail" aria-label="Workspace overview">
      <div className="rail-team">
        <div>
          <span className="rail-eyebrow">YOUR TEAM</span>
          <strong>{presence.length ? `${presence.length} online` : 'Just you for now'}</strong>
        </div>
        <div className="rail-avatars">
          {presence.slice(0, 3).map((person) => (
            <span className="rail-avatar" key={person.id} title={person.name}>
              {person.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
            </span>
          ))}
          {presence.length > 3 && <span className="rail-avatar rail-avatar-more">+{presence.length - 3}</span>}
        </div>
      </div>

      <section className="rail-card progress-card">
        <div className="rail-card-heading"><span>Board progress</span><span>{completion}%</span></div>
        <div className="progress-track"><span style={{ width: `${completion}%` }} /></div>
        <p>{completedCards} of {cards.length} {cards.length === 1 ? 'task' : 'tasks'} completed</p>
        <div className="progress-total"><strong>{cards.length}</strong><span>active tasks</span><i>✦</i></div>
      </section>

      <section className="rail-card upcoming-card">
        <div className="rail-card-heading"><span>Coming up</span><span className="rail-live-dot" /></div>
        {upcomingCards.length ? (
          <div className="upcoming-list">
            {upcomingCards.map((card) => (
              <article className="upcoming-item" key={card.id}>
                <span className={`upcoming-priority ${card.priority || 'medium'}`} />
                <div><strong>{card.title}</strong><small>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(`${card.dueDate}T12:00:00`))}</small></div>
              </article>
            ))}
          </div>
        ) : <p className="rail-empty">No upcoming due dates. You&apos;re all caught up.</p>}
      </section>

      <section className="rail-card recent-card">
        <div className="rail-card-heading"><span>Recent activity</span><span className="rail-activity-count">{recentActivity.length}</span></div>
        {recentActivity.length ? (
          <div className="rail-activity-list">
            {recentActivity.map((item) => (
              <article className="rail-activity-item" key={item.id}>
                <span className="rail-activity-avatar">{item.userName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>
                <div><p><strong>{item.userName}</strong> {item.action}{item.cardTitle ? <> <b>{item.cardTitle}</b></> : null}</p><small>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(item.createdAt))}</small></div>
              </article>
            ))}
          </div>
        ) : <p className="rail-empty">Your team&apos;s updates will show up here.</p>}
      </section>

      <div className="rail-sync" data-status={status}><span />{status === 'online' ? 'Everything is in sync' : status === 'syncing' ? 'Syncing your changes…' : status === 'offline' ? 'Working offline' : 'Reconnecting…'}</div>
    </aside>
  )
}

function WorkspaceChatPanel({ open, workspace, user, messages, status, onClose, onSend }) {
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, open])

  if (!open || !workspace) return null

  async function submit(event) {
    event.preventDefault()
    if (!draft.trim() || sending) return
    setSending(true)
    setError('')
    try {
      await onSend(draft)
      setDraft('')
    } catch (sendError) {
      setError(sendError.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <aside className="chat-drawer" aria-label={`${workspace.name} chat`}>
      <header className="chat-drawer-header">
        <div className="chat-room-avatar">✦</div>
        <div><h2>{workspace.name}</h2><p><span className={`chat-status-dot ${status}`} />Workspace chat</p></div>
        <button className="chat-close" onClick={onClose} aria-label="Close chat">×</button>
      </header>
      <div className="chat-messages" role="log" aria-live="polite" aria-label="Chat messages">
        {messages.length === 0 && <p className="chat-empty">This is the start of your team conversation. Say hello!</p>}
        {messages.map((message) => {
          const ownMessage = message.userId === user.id
          return (
            <article className={`chat-message${ownMessage ? ' own' : ''}`} key={message.id}>
              {!ownMessage && <span className="chat-message-avatar">{message.userName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>}
              <div className="chat-message-content">
                <div className="chat-message-meta"><strong>{ownMessage ? 'You' : message.userName}</strong><time>{new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(new Date(message.createdAt))}</time></div>
                <p>{message.text}</p>
              </div>
            </article>
          )
        })}
        <div ref={bottomRef} />
      </div>
      <form className="chat-compose" onSubmit={submit}>
        {error && <p className="chat-error" role="alert">{error}</p>}
        <textarea
          aria-label="Write a message"
          maxLength="1000"
          rows="2"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={`Message ${workspace.name}…`}
          disabled={sending}
        />
        <div><span>{draft.length}/1000</span><button type="submit" disabled={!draft.trim() || sending}>{sending ? 'Sending…' : 'Send'} <span aria-hidden="true">↑</span></button></div>
      </form>
    </aside>
  )
}

export default function App() {
  const [token, setTokenState] = useState(getToken)
  const [session, setSession] = useState(null)
  const [board, setBoard] = useState(null)
  const [activeBoardId, setActiveBoardId] = useState('')
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('')
  const [loading, setLoading] = useState(Boolean(getToken()))
  const [fatalError, setFatalError] = useState('')
  const [notice, setNotice] = useState('')
  const [status, setStatus] = useState(navigator.onLine ? 'reconnecting' : 'offline')
  const [presence, setPresence] = useState([])
  const [cardEditors, setCardEditors] = useState({})
  const [chatState, setChatState] = useState({ workspaceId: '', messages: [] })
  const [chatOpen, setChatOpen] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [search, setSearch] = useState('')
  const [priority, setPriority] = useState('all')
  const [assignee, setAssignee] = useState('all')
  const [label, setLabel] = useState('all')
  const [dueFilter, setDueFilter] = useState('all')
  const [showArchived, setShowArchived] = useState(false)
  const [showArchivedBoards, setShowArchivedBoards] = useState(false)
  const [membersOpen, setMembersOpen] = useState(false)
  const [activityOpen, setActivityOpen] = useState(false)
  const socketRef = useRef(null)
  const boardRef = useRef(board)
  const sessionRef = useRef(session)
  const noticeTimer = useRef(null)
  const queueKey = `taskflow:offline:${session?.user?.id || 'anonymous'}:${activeBoardId || 'none'}`

  useEffect(() => { boardRef.current = board }, [board])
  useEffect(() => { sessionRef.current = session }, [session])

  const notify = useCallback((message) => {
    setNotice(message)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 3500)
  }, [])

  const saveSession = useCallback((value) => {
    setSession(value)
    sessionRef.current = value
    setActiveWorkspaceId(value.workspaces?.[0]?.id || '')
    const boardChoice = value.boards?.[0]
    setActiveBoardId(boardChoice?.id || '')
  }, [])

  useEffect(() => {
    if (!token) return undefined
    let active = true
    request('/auth/me').then((value) => {
      if (active) saveSession(value)
    }).catch((error) => {
      if (active) {
        if (error.status === 401) {
          setToken('')
          setTokenState('')
        } else setFatalError(error.message)
      }
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, saveSession])

  useEffect(() => {
    if (!token || !activeBoardId) return undefined
    let active = true
    getBoard(activeBoardId).then((value) => {
      if (active) setBoard(value)
    }).catch((error) => {
      if (active) setFatalError(error.message)
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [activeBoardId, token])

  useEffect(() => {
    if (!token || !activeWorkspaceId) return undefined
    let active = true
    getWorkspaceMessages(activeWorkspaceId).then((messages) => {
      if (active) {
        setChatState((current) => ({
          workspaceId: activeWorkspaceId,
          messages: mergeChatMessages(current.workspaceId === activeWorkspaceId ? current.messages : [], messages),
        }))
      }
    }).catch((error) => {
      if (active) notify(`Could not load workspace chat: ${error.message}`)
    })
    return () => { active = false }
  }, [token, activeWorkspaceId, notify])

  const workspace = session?.workspaces?.find((item) => item.id === activeWorkspaceId)
  const canEdit = ['Owner', 'Admin', 'Member'].includes(workspace?.role)

  const syncQueue = useCallback(async () => {
    const key = `taskflow:offline:${sessionRef.current?.user?.id || 'anonymous'}:${activeBoardId || 'none'}`
    let queue
    try {
      queue = readOfflineQueue(localStorage, key)
    } catch (error) {
      setStatus('offline')
      notify(`Could not read saved offline changes: ${error.message}`)
      return
    }
    if (!queue.length) {
      setStatus('online')
      return
    }
    setStatus('syncing')
    let result
    try {
      result = await replayOfflineQueue(queue, async (operation) => {
        const saved = await jsonRequest(operation.path, operation.method, operation.body)
        return operation.method === 'POST' && operation.kind === 'create-card'
          ? getBoard(activeBoardId)
          : saved
      }, (_operation, snapshot) => {
        if (snapshot?.cards) setBoard(snapshot)
      }, async (_operation, error) => {
        notify(`An offline change could not be applied: ${error.message}`)
        const canonical = await getBoard(activeBoardId).catch(() => null)
        if (canonical) setBoard(canonical)
      })
      writeOfflineQueue(localStorage, key, result.pending)
    } catch (error) {
      setStatus('offline')
      notify(`Could not save offline sync progress: ${error.message}`)
      return
    }
    if (result.error) {
      setStatus('offline')
      return
    }
    setStatus('online')
    if (queue.length) notify('You’re back in sync.')
  }, [activeBoardId, notify])

  useEffect(() => {
    if (!token || !activeWorkspaceId) return undefined
    const socketUrl = import.meta.env.VITE_API_URL || window.location.origin
    const socket = io(socketUrl, { auth: { token }, reconnection: true, reconnectionDelayMax: 4000 })
    socketRef.current = socket
    socket.on('connect', () => {
      socket.emit('workspace:join', activeWorkspaceId)
      if (activeBoardId) {
        socket.emit('board:join', activeBoardId)
        syncQueue()
      } else setStatus('online')
    })
    socket.on('disconnect', () => setStatus(navigator.onLine ? 'reconnecting' : 'offline'))
    socket.on('connect_error', (error) => {
      if (error.message === 'Unauthorized') {
        setToken('')
        setTokenState('')
      } else setStatus(navigator.onLine ? 'reconnecting' : 'offline')
    })
    socket.on('workspace:error', ({ error }) => notify(error))
    socket.on('chat:message', (message) => {
      if (message.workspaceId === activeWorkspaceId) {
        setChatState((current) => ({
          workspaceId: activeWorkspaceId,
          messages: mergeChatMessages(current.workspaceId === activeWorkspaceId ? current.messages : [], [message]),
        }))
      }
    })
    socket.on('board:update', (incoming) => {
      let pending
      try {
        pending = readOfflineQueue(localStorage, queueKey)
      } catch (error) {
        notify(`Could not read saved offline changes: ${error.message}`)
        pending = []
      }
      setBoard(pending.reduce(applyOfflineOperation, incoming))
      const currentUser = sessionRef.current?.user
      const previous = boardRef.current
      if (currentUser && previous) {
        const email = currentUser.email.toLowerCase()
        for (const card of incoming.cards || []) {
          const previousCard = previous.cards.find((item) => item.id === card.id)
          const assignedNow = (card.assignees || []).some((assignee) => assignee.toLowerCase() === email)
          const assignedBefore = (previousCard?.assignees || []).some((assignee) => assignee.toLowerCase() === email)
          if (assignedNow && !assignedBefore) notify(`You were assigned to “${card.title}”.`)
          const oldCommentIds = new Set((previousCard?.comments || []).map((comment) => comment.id))
          for (const comment of card.comments || []) {
            const text = comment.text.toLowerCase()
            const mentionsUser = text.includes(`@${currentUser.name.toLowerCase()}`) || text.includes(`@${email}`)
            if (!oldCommentIds.has(comment.id) && mentionsUser) notify(`${comment.userName} mentioned you on “${card.title}”.`)
          }
        }
      }
    })
    socket.on('board:presence', setPresence)
    socket.on('card:editing', ({ cardId, userName, editing }) => {
      setCardEditors((current) => {
        const users = new Set(current[cardId] || [])
        if (editing) users.add(userName)
        else users.delete(userName)
        return { ...current, [cardId]: [...users] }
      })
    })
    return () => {
      socket.emit('workspace:leave', activeWorkspaceId)
      if (activeBoardId) socket.emit('board:leave', activeBoardId)
      socket.disconnect()
      socketRef.current = null
      setPresence([])
    }
  }, [token, activeWorkspaceId, activeBoardId, queueKey, syncQueue, notify])

  async function handleSendWorkspaceMessage(text) {
    const message = await sendWorkspaceMessage(activeWorkspaceId, text)
    setChatState((current) => ({
      workspaceId: activeWorkspaceId,
      messages: mergeChatMessages(current.workspaceId === activeWorkspaceId ? current.messages : [], [message]),
    }))
  }

  useEffect(() => {
    const onOnline = () => syncQueue()
    const onOffline = () => setStatus('offline')
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [syncQueue])

  useEffect(() => {
    if (!board || !session) return undefined
    const checkDueCards = () => {
      const now = Date.now()
      for (const card of board.cards || []) {
        if (!card.dueDate || !card.assignees?.includes(session.user.email.toLowerCase())) continue
        const dueAt = new Date(`${card.dueDate}T23:59:59`).getTime()
        if (dueAt <= now || dueAt > now + 24 * 60 * 60 * 1000) continue
        const key = `taskflow:due-notified:${session.user.id}:${card.id}:${card.dueDate}`
        if (localStorage.getItem(key)) continue
        localStorage.setItem(key, 'true')
        notify(`“${card.title}” is due within 24 hours.`)
      }
    }
    checkDueCards()
    const interval = window.setInterval(checkDueCards, 60_000)
    return () => window.clearInterval(interval)
  }, [board, session, notify])

  useEffect(() => {
    if (!session || !token) return
    const inviteToken = new URLSearchParams(window.location.search).get('invite')
    if (!inviteToken) return
    request(`/workspaces/invitations/${encodeURIComponent(inviteToken)}/accept`, { method: 'POST' })
      .then(async (joined) => {
        const fresh = await request('/auth/me')
        saveSession(fresh)
        setActiveWorkspaceId(joined.id)
        const boards = await getBoards(joined.id)
        if (boards[0]) setActiveBoardId(boards[0].id)
        window.history.replaceState({}, '', window.location.pathname)
        notify(`Joined ${joined.name}.`)
      })
      .catch((error) => notify(error.message))
  }, [session, token, saveSession, notify])

  async function runOperation(operation) {
    if (!boardRef.current) return false
    if (!navigator.onLine || status === 'offline') {
      try {
        enqueueOfflineOperation(localStorage, queueKey, operation)
      } catch (error) {
        notify(`Could not save this change offline: ${error.message}`)
        return false
      }
      setBoard((current) => applyOfflineOperation(current, operation))
      setStatus('offline')
      notify('Saved on this device. It will sync when you reconnect.')
      return true
    }
    try {
      const result = await jsonRequest(operation.path, operation.method, operation.body)
      if (result?.cards) setBoard(result)
      else if (operation.kind === 'create-card') setBoard(await getBoard(activeBoardId))
      return true
    } catch (error) {
      if (!error.status) {
        try {
          enqueueOfflineOperation(localStorage, queueKey, operation)
        } catch (storageError) {
          notify(`Could not save this change offline: ${storageError.message}`)
          return false
        }
        setBoard((current) => applyOfflineOperation(current, operation))
        setStatus('offline')
        notify('Connection lost. Your change is saved locally and will sync later.')
        return true
      }
      notify(error.message)
      if (error.status === 403) {
        setSession((current) => ({ ...current, workspaces: current.workspaces.map((item) => item.id === activeWorkspaceId ? { ...item, role: 'Viewer' } : item) }))
      }
      getBoard(activeBoardId).then(setBoard).catch(() => {})
      return false
    }
  }

  async function saveCard(fields) {
    if (!dialog?.listId && !dialog?.card) return false
    if (dialog.card) {
      return runOperation({
        kind: 'edit-card',
        method: 'PATCH',
        path: `/boards/${activeBoardId}/cards/${dialog.card.id}`,
        cardId: dialog.card.id,
        body: { ...fields, baseRevision: dialog.baseRevision },
      })
    }
    const id = crypto.randomUUID()
    return runOperation({
      kind: 'create-card',
      method: 'POST',
      path: `/boards/${activeBoardId}/cards`,
      body: { id, ...fields, status: dialog.listId },
    })
  }

  async function doMove(cardId, statusId, position) {
    const operation = {
      kind: 'move-card',
      method: 'PATCH',
      path: `/boards/${activeBoardId}/cards/${cardId}/move`,
      cardId,
      body: { status: statusId, position },
    }
    setBoard((current) => applyOfflineOperation(current, operation))
    return runOperation(operation)
  }

  async function handleWorkspaceChange(workspaceId) {
    setBoard(null)
    setActiveWorkspaceId(workspaceId)
    const boards = await getBoards(workspaceId, showArchivedBoards)
    setSession((current) => ({ ...current, boards: [...current.boards.filter((item) => item.workspaceId !== workspaceId), ...boards.map((item) => ({ ...item, workspaceId }))] }))
    setActiveBoardId(boards[0]?.id || '')
  }

  async function handleCreateWorkspace() {
    const name = window.prompt('Name your workspace')
    if (!name?.trim()) return
    try {
      const result = await createWorkspace(name.trim())
      setSession((current) => ({
        ...current,
        workspaces: [...current.workspaces, result.workspace],
        boards: [...current.boards, { ...result.board, workspaceId: result.workspace.id }],
      }))
      setActiveWorkspaceId(result.workspace.id)
      setActiveBoardId(result.board.id)
    } catch (error) { notify(error.message) }
  }

  async function handleCreateBoard() {
    const title = window.prompt('Name your board')
    if (!title?.trim()) return
    try {
      const result = await createBoard(activeWorkspaceId, title.trim())
      setSession((current) => ({ ...current, boards: [...current.boards, { ...result, workspaceId: activeWorkspaceId }] }))
      setActiveBoardId(result.id)
    } catch (error) { notify(error.message) }
  }

  async function handleToggleArchivedBoards() {
    const next = !showArchivedBoards
    try {
      const boards = await getBoards(activeWorkspaceId, next)
      setSession((current) => ({ ...current, boards: [...current.boards.filter((item) => item.workspaceId !== activeWorkspaceId), ...boards.map((item) => ({ ...item, workspaceId: activeWorkspaceId }))] }))
      setShowArchivedBoards(next)
    } catch (error) { notify(error.message) }
  }

  async function handleRestoreBoard(boardId) {
    try {
      await restoreBoard(boardId)
      const boards = await getBoards(activeWorkspaceId)
      setSession((current) => ({ ...current, boards: [...current.boards.filter((item) => item.workspaceId !== activeWorkspaceId), ...boards.map((item) => ({ ...item, workspaceId: activeWorkspaceId }))] }))
      setShowArchivedBoards(false)
      notify('Board restored.')
    } catch (error) { notify(error.message) }
  }

  async function handleArchiveBoard() {
    if (!board || !window.confirm(`Archive “${board.title}”? You can restore it later.`)) return
    try {
      await archiveBoard(activeBoardId)
      const remaining = session.boards.filter((item) => item.id !== activeBoardId)
      setSession((current) => ({ ...current, boards: remaining }))
      setBoard(null)
      setActiveBoardId(remaining.find((item) => item.workspaceId === activeWorkspaceId)?.id || '')
      notify('Board archived.')
    } catch (error) { notify(error.message) }
  }

  async function inviteMember() {
    const email = window.prompt('Invite by email (optional)')
    if (email === null) return
    const role = window.prompt('Choose a role: Admin, Member, or Viewer', 'Member') || 'Member'
    try {
      const invitation = await createInvite(activeWorkspaceId, email, role)
      try {
        await navigator.clipboard.writeText(invitation.inviteUrl)
        notify('Invite link copied. It expires in 7 days.')
      } catch {
        window.prompt('Copy this invitation link (expires in 7 days)', invitation.inviteUrl)
      }
    } catch (error) { notify(error.message) }
  }

  async function handleRenameBoard() {
    const title = window.prompt('Rename board', board?.title || '')
    if (!title?.trim()) return
    try {
      setBoard(await renameBoard(activeBoardId, title.trim()))
      setSession((current) => ({ ...current, boards: current.boards.map((item) => item.id === activeBoardId ? { ...item, title: title.trim() } : item) }))
    } catch (error) { notify(error.message) }
  }

  async function handleUndo() {
    try {
      setBoard(await undoBoardAction(activeBoardId))
      notify('Your last card change was undone.')
    } catch (error) { notify(error.message) }
  }

  async function addNewList() {
    const title = window.prompt('Name your list')
    if (!title?.trim()) return
    try {
      const result = await createList(activeBoardId, title.trim())
      setBoard(result)
    } catch (error) { notify(error.message) }
  }

  async function handleRenameList(list) {
    const title = window.prompt('Rename list', list.title)
    if (!title?.trim()) return
    try {
      setBoard(await updateList(activeBoardId, list.id, { title: title.trim() }))
    } catch (error) { notify(error.message) }
  }

  async function handleMoveList(listId, position) {
    try {
      setBoard(await updateList(activeBoardId, listId, { position }))
    } catch (error) { notify(error.message) }
  }

  async function handleArchiveList(listId, archived) {
    try {
      setBoard(await updateList(activeBoardId, listId, { archived }))
    } catch (error) { notify(error.message) }
  }

  async function handleArchive(cardId, isArchived) {
    const operation = {
      kind: 'archive-card', method: 'PATCH',
      path: `/boards/${activeBoardId}/cards/${cardId}/archive`,
      cardId, body: { archived: !isArchived },
    }
    const saved = await runOperation(operation)
    if (saved) setDialog(null)
  }

  async function handleComment(cardId, text) {
    try {
      setBoard(await addComment(activeBoardId, cardId, text))
      notify('Comment added.')
    } catch (error) { notify(error.message) }
  }

  function signOut() {
    setToken('')
    setTokenState('')
    setSession(null)
    setBoard(null)
    setActiveBoardId('')
  }

  const boardCards = useMemo(() => (board?.cards || []).filter((card) => !card.archived), [board])
  const activeBoard = session?.boards?.find((item) => item.id === activeBoardId)
  const isBoardMissing = Boolean(fatalError && activeBoardId && board?.id !== activeBoardId)
  const isBoardLoading = loading || Boolean(activeBoardId && board?.id !== activeBoardId && !fatalError)

  if (!token) return <AuthScreen onAuthenticated={(value) => { saveSession(value); setTokenState(value.token) }} />
  if (loading && !session) return <main className="loading-screen">Opening your workspace…</main>
  if (fatalError && !session) return <main className="error-screen"><h1>We couldn’t connect</h1><p>{fatalError}</p><button className="primary-button" onClick={() => window.location.reload()}>Try again</button></main>
  if (!session) return <main className="loading-screen">Restoring your session…</main>

  return (
    <div className="taskflow-app">
      <aside className="app-sidebar">
        <a className="app-brand" href="/" aria-label="Taskflow home"><span className="brand-mark">T</span><span>taskflow</span></a>
        <div className="workspace-picker-wrap">
          <span className="sidebar-caption">WORKSPACE</span>
          <select aria-label="Choose workspace" value={activeWorkspaceId} onChange={(event) => handleWorkspaceChange(event.target.value)}>
            {session.workspaces.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
          <button className="sidebar-subtle" onClick={handleCreateWorkspace}>＋ New workspace</button>
        </div>
        <button className={`board-nav-item chat-nav-item${chatOpen ? ' active' : ''}`} onClick={() => setChatOpen(true)}>
          <span className="board-nav-icon">◉</span>Messages
        </button>
        <div className="sidebar-boards">
          <div className="sidebar-section-heading"><span className="sidebar-caption">{showArchivedBoards ? 'ARCHIVED BOARDS' : 'YOUR BOARDS'}</span><button onClick={handleToggleArchivedBoards} aria-label={showArchivedBoards ? 'Show active boards' : 'Show archived boards'}>↻</button></div>
          {session.boards.filter((item) => item.workspaceId === activeWorkspaceId || !item.workspaceId && session.workspaces.length === 1).map((item) => showArchivedBoards
            ? <div className="archived-board-row" key={item.id}><span>{item.title}</span><button onClick={() => handleRestoreBoard(item.id)}>Restore</button></div>
            : <button key={item.id} className={`board-nav-item ${item.id === activeBoardId ? 'active' : ''}`} onClick={() => setActiveBoardId(item.id)}><span className="board-nav-icon">▦</span>{item.title}</button>)}
          {session.boards.filter((item) => item.workspaceId === activeWorkspaceId || !item.workspaceId).length === 0 && <p className="sidebar-empty">{showArchivedBoards ? 'No archived boards' : 'No boards yet'}</p>}
          {canEdit && <button className="sidebar-subtle" onClick={handleCreateBoard}>＋ Create a board</button>}
        </div>
        <div className="sidebar-bottom">
          {['Owner', 'Admin'].includes(workspace?.role) && <button className="invite-button" onClick={inviteMember}>＋ Invite people</button>}
          {['Owner', 'Admin'].includes(workspace?.role) && <button className="manage-members-button" onClick={() => setMembersOpen(true)}>Manage members</button>}
          <div className="profile-block"><span className="profile-avatar">{session.user.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><div><strong>{session.user.name}</strong><small>{workspace?.role || 'Member'}</small></div><button className="signout-button" onClick={signOut} aria-label="Sign out" title="Sign out">↗</button></div>
        </div>
      </aside>
      <main className="workspace-main">
        <header className="workspace-header">
          <div><div className="breadcrumb">{workspace?.name || 'Workspace'} <span>/</span> Board</div><h1>{board?.title || activeBoard?.title || 'Your board'}{canEdit && board && <button className="rename-board" onClick={handleRenameBoard} aria-label="Rename board">✎</button>}</h1></div>
          <div className="header-actions">
            <span className="role-pill">{workspace?.role}</span>
            <button className="secondary-button chat-toggle" onClick={() => setChatOpen((value) => !value)} aria-expanded={chatOpen}>Messages</button>
            <button className="secondary-button header-secondary" onClick={() => setActivityOpen((value) => !value)}>{activityOpen ? 'Hide activity' : 'Activity'}</button>
            {canEdit && <button className="secondary-button header-secondary" onClick={handleUndo}>Undo</button>}
            {['Owner', 'Admin'].includes(workspace?.role) && board && <button className="secondary-button header-secondary" onClick={handleArchiveBoard}>Archive board</button>}
            {canEdit && <button className="primary-button new-card-top" onClick={() => setDialog({ listId: board?.lists?.find((item) => !item.archived)?.id || 'todo' })}>＋ New card</button>}
          </div>
        </header>
        <div className="board-subheading">
          <p>Make things simple. Keep your team in sync.</p>
          {board?.activity?.[0] && <span>Last updated by {board.activity[0].userName}</span>}
        </div>
        {fatalError && <div className="inline-error" role="alert">{fatalError} <button onClick={() => setFatalError('')}>Dismiss</button></div>}
        {isBoardMissing ? <div className="board-loading"><h2>Board unavailable</h2><p>{fatalError}</p><button className="secondary-button" onClick={() => { setFatalError(''); getBoard(activeBoardId).then(setBoard).catch((error) => setFatalError(error.message)) }}>Try again</button></div> : isBoardLoading ? <div className="board-loading">Loading your board…</div> : board ? (
          <BoardView
            board={board} status={status} presence={presence} canEdit={canEdit}
            onNewCard={(listId) => setDialog({ listId })}
            onEditCard={(card) => {
              setDialog({ card, baseRevision: board.revision })
              if (canEdit) socketRef.current?.emit('card:editing', { boardId: activeBoardId, cardId: card.id, editing: true })
            }}
            onMove={doMove} onMoveList={handleMoveList} onAddList={addNewList} onRenameList={handleRenameList} onArchiveList={handleArchiveList}
            search={search} onSearch={setSearch} priority={priority} onPriority={setPriority} assignee={assignee} onAssignee={setAssignee} label={label} onLabel={setLabel} dueFilter={dueFilter} onDueFilter={setDueFilter}
            showArchived={showArchived} onShowArchived={() => setShowArchived((value) => !value)}
          />
        ) : <div className="empty-board"><span>▦</span><h2>Start with a board</h2><p>Create a board to begin planning work with your team.</p>{canEdit && <button className="primary-button" onClick={handleCreateBoard}>Create your first board</button>}</div>}
        {activityOpen && board && <section className="activity-feed"><header><h2>Board activity</h2><span>Latest updates</span></header>{board.activity.slice(0, 12).map((item) => <article key={item.id}><span className="activity-avatar">{item.userName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><p><strong>{item.userName}</strong> {item.action}{item.cardTitle ? <> <b>{item.cardTitle}</b></> : null}<small>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(item.createdAt))}</small></p></article>)}{board.activity.length === 0 && <p className="member-empty">No activity yet.</p>}</section>}
        {board && <div className="board-summary">{boardCards.length} active {boardCards.length === 1 ? 'card' : 'cards'} <span>·</span> {presence.length} {presence.length === 1 ? 'person' : 'people'} viewing</div>}
      </main>
      <WorkspaceRail board={board} status={status} presence={presence} />
      <WorkspaceChatPanel
        open={chatOpen}
        workspace={workspace}
        user={session.user}
        messages={chatState.workspaceId === activeWorkspaceId ? chatState.messages : []}
        status={status}
        onClose={() => setChatOpen(false)}
        onSend={handleSendWorkspaceMessage}
      />
      {dialog && <CardDialog
        key={dialog.card?.id || dialog.listId}
        card={dialog.card} canEdit={canEdit} editingUsers={cardEditors[dialog.card?.id] || []}
        history={(board?.activity || []).filter((item) => item.cardId === dialog.card?.id)}
        onClose={() => {
          if (dialog.card && canEdit) socketRef.current?.emit('card:editing', { boardId: activeBoardId, cardId: dialog.card.id, editing: false })
          setDialog(null)
        }}
        onSave={saveCard}
        onComment={handleComment}
        onArchive={handleArchive}
      />}
      {membersOpen && <MembersDialog workspaceId={activeWorkspaceId} onClose={() => setMembersOpen(false)} notify={notify} />}
      {notice && <div className="toast board-toast" role="status">{notice}</div>}
    </div>
  )
}
