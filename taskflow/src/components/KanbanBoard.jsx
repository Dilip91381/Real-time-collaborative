import TaskCard from './TaskCard'

const columns = [
  { id: 'todo', title: 'To Do', tone: 'gray' },
  { id: 'progress', title: 'In Progress', tone: 'blue' },
  { id: 'review', title: 'Review', tone: 'yellow' },
  { id: 'done', title: 'Done', tone: 'green' },
]

export default function KanbanBoard({ tasks, onMove, onDelete, onAction }) {
  return (
    <section className="kanban" aria-label="Task board">
      {columns.map((column) => {
        const columnTasks = tasks.filter((task) => task.status === column.id)
        return (
          <div
            className="kanban-column"
            key={column.id}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              const taskId = Number(event.dataTransfer.getData('text/plain'))
              if (taskId) onMove(taskId, column.id)
            }}
          >
            <div className="column-header">
              <div>
                <span className={`column-dot ${column.tone}`} />
                <h2>{column.title}</h2>
                <span className="task-count">{columnTasks.length}</span>
              </div>
              <button aria-label={`More ${column.title} options`}>•••</button>
            </div>
            <div className="column-cards">
              {columnTasks.map((task) => (
                <div
                  key={task.id}
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData('text/plain', String(task.id))}
                >
                  <TaskCard task={task} onMove={onMove} onDelete={onDelete} onAction={onAction} />
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </section>
  )
}
