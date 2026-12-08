const statusNames = {
  todo: 'To Do',
  progress: 'In Progress',
  review: 'Review',
  done: 'Complete',
}

function dueLabel(date) {
  if (!date) return 'No due date'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(`${date}T12:00:00`))
}

export default function TaskCard({ task, onMove, onDelete, onAction }) {
  return (
    <article className="task-card">
      <div className="task-card-top">
        <span className={`task-category ${task.category?.toLowerCase() || 'design'}`}>{task.category || 'General'}</span>
        <details className="task-menu">
          <summary aria-label={`Task actions for ${task.title}`}>•••</summary>
          <div className="task-menu-popover">
            <span>Move to</span>
            {Object.entries(statusNames).map(([status, name]) => (
              <button key={status} onClick={() => onMove(task.id, status)}>{name}</button>
            ))}
            <button className="delete-task" onClick={() => onDelete(task.id)}>Delete task</button>
          </div>
        </details>
      </div>
      <h3>{task.title}</h3>
      <p>{task.description}</p>
      <div className="task-meta">
        <span className="task-due">{dueLabel(task.dueDate)}</span>
        <span className="task-card-actions">
          <button title="Comments" aria-label={`Comments for ${task.title}`} onClick={() => onAction?.('Comments opened', task)}>▤</button>
          <button title="Attachments" aria-label={`Attachments for ${task.title}`} onClick={() => onAction?.('Attachments opened', task)}>♧</button>
          <button title="Due date" aria-label={`Due date for ${task.title}`} onClick={() => onAction?.(`Due ${dueLabel(task.dueDate)}`, task)}>▢</button>
          <span className="avatar" style={{ backgroundColor: task.assigneeColor }}>{task.assignee}</span>
        </span>
      </div>
    </article>
  )
}
