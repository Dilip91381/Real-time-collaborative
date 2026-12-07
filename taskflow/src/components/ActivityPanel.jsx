import { useEffect, useState } from 'react'

const activities = [
  { initials: 'AJ', name: 'Alex Johnson', action: 'changed status of', item: 'Mobile App Redesign', time: '18:00', color: '#e5c779' },
  { initials: 'DK', name: 'Daniel Kim', action: 'updated description of', item: 'User onboarding flow', time: '17:50', color: '#79c9ba' },
  { initials: 'SY', name: 'System', action: 'deadline for', item: 'Backend migration tomorrow', time: '14:30', color: '#777d8a' },
  { initials: 'AV', name: 'Anna Volkova', action: 'mentioned you in a comment on', item: 'Marketing strategy', time: '12:45', color: '#cba9e8' },
  { initials: 'TT', name: 'Time Tracking', action: 'logged 2h 20m today on', item: 'Mobile app development', time: '11:00', color: '#7798e6' },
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

  useEffect(() => {
    if (!running) return undefined
    const timerId = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timerId)
  }, [running])

  return (
    <aside className="activity-panel">
      <div className="activity-heading">
        <h2>My Activity</h2>
        <button className="notification-button" aria-label="Notifications">♧<span /></button>
      </div>

      <section className="working-time">
        <div className="panel-section-heading">
          <h3>Working Time</h3>
          <button aria-label="Choose date">▢</button>
        </div>
        <div className="time-legend">
          <span><i className="level-1" />0h</span>
          <span><i className="level-2" />2h</span>
          <span><i className="level-3" />4h</span>
          <span><i className="level-4" />8h</span>
        </div>
        <div className="time-grid" aria-label="Weekly working time chart">
          {Array.from({ length: 49 }, (_, index) => {
            const level = [1, 2, 4, 3, 2, 4, 1, 3, 2, 4, 2, 3, 1, 2, 4, 3, 4, 2, 1, 3, 2, 4, 3, 2, 4, 1, 2, 3, 4, 2, 1, 3, 2, 4, 3, 2, 4, 1, 3, 2, 4, 2, 3, 1, 2, 4, 3, 2, 4][index]
            return <span className={`time-cell level-${level}`} key={index} />
          })}
        </div>
        <div className="week-labels">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span key={day}>{day}</span>)}
        </div>
      </section>

      <section className="inbox">
        <div className="panel-section-heading">
          <h3>Inbox</h3>
          <button className="inbox-filter">Today⌄</button>
        </div>
        <div className="activity-list">
          {activities.map((activity) => (
            <article className="activity-item" key={`${activity.name}-${activity.time}`}>
              <span className="activity-avatar" style={{ backgroundColor: activity.color }}>{activity.initials}</span>
              <p><strong>{activity.name}</strong> {activity.action} <a href="#task">{activity.item}</a></p>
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
