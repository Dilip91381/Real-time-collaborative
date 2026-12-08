import { useEffect, useMemo, useState } from 'react'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import KanbanBoard from './components/KanbanBoard'
import AddTaskModal from './components/AddTaskModal'
import ActivityPanel from './components/ActivityPanel'
import { createTask, deleteTask as removeTask, getTasks, updateTask } from './api/tasks'
import './App.css'

const statusNames = {
  todo: 'To Do',
  progress: 'In Progress',
  review: 'Review',
  done: 'Complete',
}

function formatDueDate(date) {
  if (!date) return 'No due date'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(`${date}T12:00:00`))
}

function TaskList({ tasks, onMove, onDelete }) {
  return (
    <div className="task-list">
      <div className="task-list-heading">
        <span>Task name</span><span>Category</span><span>Due date</span><span>Status</span><span>Priority</span><span />
      </div>
      {tasks.map((task) => (
        <div className="task-list-row" key={task.id}>
          <strong>{task.title}</strong>
          <span className={`task-category ${task.category?.toLowerCase() || 'design'}`}>{task.category}</span>
          <span>{formatDueDate(task.dueDate)}</span>
          <select aria-label={`Status for ${task.title}`} value={task.status} onChange={(event) => onMove(task.id, event.target.value)}>
            {Object.entries(statusNames).map(([status, name]) => <option value={status} key={status}>{name}</option>)}
          </select>
          <span className={`priority-text ${task.priority}`}>{task.priority}</span>
          <button className="list-delete" onClick={() => onDelete(task.id)} aria-label={`Delete ${task.title}`}>×</button>
        </div>
      ))}
      {tasks.length === 0 && <p className="empty-state">No tasks match your filters.</p>}
    </div>
  )
}

function CalendarView({ tasks }) {
  const days = useMemo(() => {
    const firstDay = new Date()
    firstDay.setHours(0, 0, 0, 0)
    return Array.from({ length: 14 }, (_, index) => {
      const date = new Date(firstDay)
      date.setDate(firstDay.getDate() + index)
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      return { key, date }
    })
  }, [])

  return (
    <div className="calendar-view">
      {days.map(({ key, date }) => (
        <section className="calendar-day" key={key}>
          <div className="calendar-day-heading">
            <span>{new Intl.DateTimeFormat('en', { weekday: 'short' }).format(date)}</span>
            <strong>{date.getDate()}</strong>
          </div>
          {tasks.filter((task) => task.dueDate === key).map((task) => (
            <article className={`calendar-task ${task.status}`} key={task.id}>
              <span>{task.title}</span>
              <small>{statusNames[task.status]}</small>
            </article>
          ))}
        </section>
      ))}
    </div>
  )
}

function App() {
  const [tasks, setTasks] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [activeNav, setActiveNav] = useState('Overview')
  const [modalOpen, setModalOpen] = useState(false)
  const [view, setView] = useState('board')
  const [priority, setPriority] = useState('all')
  const [onlyMine, setOnlyMine] = useState(false)
  const [showCompleted, setShowCompleted] = useState(true)
  const [toast, setToast] = useState('')

  useEffect(() => {
    let active = true

    getTasks()
      .then((loadedTasks) => {
        if (active) setTasks(loadedTasks)
      })
      .catch((error) => {
        if (active) setLoadError(error.message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  function notify(message) {
    setToast(message)
    window.clearTimeout(notify.timeout)
    notify.timeout = window.setTimeout(() => setToast(''), 2200)
  }

  const visibleTasks = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tasks.filter((task) => {
      const matchesSearch = !query || `${task.title} ${task.description} ${task.category}`.toLowerCase().includes(query)
      const matchesPriority = priority === 'all' || task.priority === priority
      const matchesAssignee = !onlyMine || task.assignee === 'JD'
      const matchesStatus = showCompleted || task.status !== 'done'
      return matchesSearch && matchesPriority && matchesAssignee && matchesStatus
    })
  }, [tasks, search, priority, onlyMine, showCompleted])

  async function moveTask(id, status) {
    try {
      const updatedTask = await updateTask(id, { status })
      setTasks((current) => current.map((task) => (task.id === updatedTask.id ? updatedTask : task)))
    } catch (error) {
      notify(`Could not update task: ${error.message}`)
    }
  }

  async function deleteTask(id) {
    try {
      await removeTask(id)
      setTasks((current) => current.filter((task) => task.id !== id))
      notify('Task deleted')
    } catch (error) {
      notify(`Could not delete task: ${error.message}`)
    }
  }

  async function addTask(form) {
    try {
      const createdTask = await createTask({
        ...form,
        assignee: 'JD',
        assigneeColor: '#e5c779',
      })
      setTasks((current) => [...current, createdTask])
      setModalOpen(false)
      notify('Task created')
      return true
    } catch (error) {
      notify(`Could not create task: ${error.message}`)
      return false
    }
  }

  function handleTaskAction(action, task) {
    notify(`${action}: ${task.title}`)
  }

  return (
    <div className="app-shell">
      <Sidebar activeNav={activeNav} onNavChange={setActiveNav} />
      <main className="main-content">
        <Header
          search={search}
          onSearchChange={setSearch}
          onAddTask={() => setModalOpen(true)}
          view={view}
          onViewChange={setView}
          priority={priority}
          onPriorityChange={setPriority}
          onlyMine={onlyMine}
          onToggleMine={() => setOnlyMine((value) => !value)}
          showCompleted={showCompleted}
          onToggleCompleted={() => setShowCompleted((value) => !value)}
        />
        <section className="board-content">
          {view === 'board' && (
            <div className="board-intro">
              <div>
                <h1>Make Things Simple!</h1>
                <p>Management has come a long way. We can help you manage your big tasks.</p>
              </div>
              <button className="new-task-ghost" onClick={() => setModalOpen(true)}>+ New task</button>
            </div>
          )}
          {isLoading && <p className="empty-state board-empty">Loading tasks...</p>}
          {!isLoading && loadError && <p className="empty-state board-empty" role="alert">Could not load tasks: {loadError}</p>}
          {!isLoading && !loadError && (
            <>
              {view === 'board' && <KanbanBoard tasks={visibleTasks} onMove={moveTask} onDelete={deleteTask} onAction={handleTaskAction} />}
              {view === 'list' && <TaskList tasks={visibleTasks} onMove={moveTask} onDelete={deleteTask} />}
              {view === 'calendar' && <CalendarView tasks={visibleTasks} />}
              {visibleTasks.length === 0 && view !== 'list' && <p className="empty-state board-empty">No tasks match your filters.</p>}
            </>
          )}
        </section>
      </main>
      <ActivityPanel />
      <AddTaskModal open={modalOpen} onClose={() => setModalOpen(false)} onAdd={addTask} />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}

export default App
