export default function TaskCard({ task, onMove }) {
  const statuses = ['todo', 'progress', 'review', 'done']
  const statusIndex = statuses.indexOf(task.status)

  return (
    <article className="task-card">
      <div className="task-card-top">
        <span className={`priority ${task.priority}`}>{task.priority}</span>
        <button className="task-menu" aria-label={`Move ${task.title}`}>•••</button>
      </div>
      <h3>{task.title}</h3>
      <p>{task.description}</p>
      <div className="task-meta">
        <span className="due-date">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M16 3v4M8 3v4M3 10h18" />
          </svg>
          {task.dueDate}
        </span>
        <button
          className="avatar"
          style={{ backgroundColor: task.assigneeColor }}
          onClick={() => onMove(task.id, statuses[Math.min(statusIndex + 1, statuses.length - 1)])}
          title="Move to next column"
        >
          {task.assignee}
        </button>
      </div>
    </article>
  )
}
