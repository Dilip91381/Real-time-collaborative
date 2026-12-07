export default function Header({ search, onSearchChange, onAddTask }) {
  return (
    <header className="header">
      <div>
        <h1>Task Dashboard</h1>
        <p>Welcome back, Jordan</p>
      </div>
      <div className="header-actions">
        <label className="search-box">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search tasks..."
          />
        </label>
        <button className="icon-button" aria-label="Notifications">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
          <span className="notification-dot" />
        </button>
        <button className="add-task-button" onClick={onAddTask}>
          <span>+</span> Add Task
        </button>
      </div>
    </header>
  )
}
