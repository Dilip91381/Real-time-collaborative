import { useMemo, useState } from 'react'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import StatCard from './components/StatCard'
import KanbanBoard from './components/KanbanBoard'
import AddTaskModal from './components/AddTaskModal'
import { initialTasks } from './data/tasks'
import './App.css'

function App() {
  const [tasks, setTasks] = useState(initialTasks)
  const [search, setSearch] = useState('')
  const [activeNav, setActiveNav] = useState('Overview')
  const [modalOpen, setModalOpen] = useState(false)

  const visibleTasks = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return tasks
    return tasks.filter((task) =>
      `${task.title} ${task.description} ${task.priority}`.toLowerCase().includes(query),
    )
  }, [tasks, search])

  function moveTask(id, status) {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, status } : task)),
    )
  }

  function addTask(form) {
    setTasks((current) => [
      ...current,
      {
        ...form,
        id: Date.now(),
        dueDate: 'Sep 28',
        assignee: 'JD',
        assigneeColor: '#6c63ff',
      },
    ])
    setModalOpen(false)
  }

  const completed = tasks.filter((task) => task.status === 'done').length
  const inProgress = tasks.filter((task) => task.status === 'progress').length
  const dueSoon = tasks.filter((task) => task.status !== 'done' && task.priority === 'high').length

  const statIcon = {
    tasks: <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M8 9h8M8 13h5M16 16l2 2 3-4" /></svg>,
    progress: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
    complete: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></svg>,
    due: <svg viewBox="0 0 24 24"><path d="M12 3 2.5 20h19Z" /><path d="M12 9v5M12 17v.1" /></svg>,
  }

  return (
    <div className="app-shell">
      <Sidebar activeNav={activeNav} onNavChange={setActiveNav} />
      <main className="main-content">
        <Header search={search} onSearchChange={setSearch} onAddTask={() => setModalOpen(true)} />
        <section className="dashboard">
          <div className="stats-grid">
            <StatCard label="Total Tasks" value={tasks.length} change="+12%" tone="purple" icon={statIcon.tasks} />
            <StatCard label="In Progress" value={inProgress} change="+8%" tone="blue" icon={statIcon.progress} />
            <StatCard label="Completed" value={completed} change="+18%" tone="green" icon={statIcon.complete} />
            <StatCard label="Due Soon" value={dueSoon} tone="yellow" icon={statIcon.due} />
          </div>
          <KanbanBoard tasks={visibleTasks} onMove={moveTask} />
        </section>
      </main>
      <AddTaskModal open={modalOpen} onClose={() => setModalOpen(false)} onAdd={addTask} />
    </div>
  )
}

export default App
