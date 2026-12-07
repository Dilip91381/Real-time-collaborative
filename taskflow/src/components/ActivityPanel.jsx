import { useEffect, useState } from 'react'

const activities = [
  { initials: 'AJ', name: 'Alex Johnson', action: 'changed status of', item: 'Mobile App Redesign', time: '18:00', color: '#e5c779' },
  { initials: 'DK', name: 'Daniel Kim', action: 'updated description of', item: 'User onboarding flow', time: '17:50', color: '#79c9ba' },
  { initials: 'SY', name: 'System', action: 'deadline for', item: 'Backend migration tomorrow', time: '14:30', color: '#777d8a' },
  { initials: 'AV', name: 'Anna Volkova', action: 'mentioned you in a comment on', item: 'Marketing strategy', time: '12:45', color: '#cba9e8' },
]

function formatTime(seconds) {
  const hours = Math.floor(seconds / 3600).toString().padStart(2, '0')
  const minutes = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0')
  const remainder = (seconds % 60).toString().padStart(2, '0')
  return `${hours}:${minutes}:${remainder}`
}

export default function ActivityPanel() {
  const [seconds, setSeconds] = useState(0)
  const [running, setRunning] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [note, setNote] = useState('')
  const [inboxFilter, setInboxFilter] = useState('Today')

  useEffect(() => {
    if (!running) return undefined
    const timerId = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timerId)
  }, [running])

  return (
    <aside className="activity-panel">
      <div className="activity-heading">
        <h2>Today notes</h2>
        <button className="notification-button" aria-label={noteOpen ? 'Close notes' : 'Add note'} onClick={() => setNoteOpen((value) => !value)}>+</button>
      </div>

      {noteOpen ? (
        <section className="today-note-editor">
          <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Write a note..." autoFocus />
        </section>
      ) : (
        <section className="today-note">
          <p>{note || 'Just finished planning the product roadmap for this month.'}</p>
          <div>
            <span>Created in 2025</span>
            <button aria-label="Add note" onClick={() => setNoteOpen(true)}>+ Add note</button>
          </div>
        </section>
      )}

      <section className="files-panel">
        <div className="panel-section-heading">
          <h3>My files</h3>
          <button aria-label="More file options">•••</button>
        </div>
        <div className="file-drop">
          <div className="file-preview"><span>☁</span></div>
          <strong>You haven&apos;t added a file yet</strong>
          <button onClick={() => document.querySelector('.file-upload')?.click()}>Add file</button>
          <input className="file-upload" type="file" hidden onChange={(event) => event.target.files?.[0] && setNote(`Added ${event.target.files[0].name}`)} />
        </div>
        <div className="file-types">
          <button onClick={() => setNote('PDF file added')}>▣<span>PDF file</span></button>
          <button onClick={() => setNote('Figma file added')}>F<span>Figma file</span></button>
          <button onClick={() => setNote('Image file added')}>◩<span>Image</span></button>
          <button onClick={() => setNote('Media file added')}>＋<span>Add file</span></button>
        </div>
      </section>

      <section className="inbox">
        <div className="panel-section-heading">
          <h3>Activity</h3>
          <button className="inbox-filter" onClick={() => setInboxFilter((value) => value === 'Today' ? 'Week' : 'Today')}>{inboxFilter}⌄</button>
        </div>
        <div className="activity-list">
          {activities.map((activity) => (
            <article className="activity-item" key={`${activity.name}-${activity.time}`}>
              <span className="activity-avatar" style={{ backgroundColor: activity.color }}>{activity.initials}</span>
              <p><strong>{activity.name}</strong> {activity.action} <a href={`#${activity.item.replaceAll(' ', '-')}`}>{activity.item}</a></p>
              <time>{activity.time}</time>
            </article>
          ))}
        </div>
      </section>

      <section className="timer-card">
        <div>
          <span className="timer-label">Time tracking</span>
          <strong>{formatTime(seconds)}</strong>
        </div>
        <button
          className={running ? 'timer-button running' : 'timer-button'}
          onClick={() => setRunning((value) => !value)}
          aria-label={running ? 'Pause time tracking' : 'Start time tracking'}
        >
          {running ? 'Ⅱ' : '▶'}
        </button>
      </section>
    </aside>
  )
}
