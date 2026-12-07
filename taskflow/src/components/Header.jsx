export default function Header({
  search,
  onSearchChange,
  onAddTask,
  view,
  onViewChange,
  priority,
  onPriorityChange,
  onlyMine,
  onToggleMine,
  showCompleted,
  onToggleCompleted,
}) {
  return (
    <header className="header">
      <div className="workspace-heading">
        <div className="heading-title">
          <h1>Publications</h1>
          <button className="heading-menu" aria-label="Workspace menu">⌄</button>
        </div>
        <nav className="view-tabs" aria-label="Task view">
          {['List', 'Board', 'Calendar'].map((item) => (
            <button
              key={item}
              className={view === item.toLowerCase() ? 'view-tab active' : 'view-tab'}
              onClick={() => onViewChange(item.toLowerCase())}
            >
              <span className={`view-symbol ${item.toLowerCase()}`} aria-hidden="true" />
              {item}
            </button>
          ))}
        </nav>
      </div>
      <div className="header-actions">
        <button className="add-task-button" onClick={onAddTask}><span>+</span> Add task</button>
        <button className="more-button" aria-label="More workspace actions">•••</button>
      </div>
      <div className="task-toolbar">
        <label className="search-box">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks"
          />
        </label>
        <label className="filter-control">
          <span className="filter-glyph">≡</span>
          <span>Filters</span>
          <select value={priority} onChange={(event) => onPriorityChange(event.target.value)} aria-label="Filter by priority">
            <option value="all">All priorities</option>
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>
        </label>
        <button className={onlyMine ? 'toolbar-button active' : 'toolbar-button'} onClick={onToggleMine}>
          <span className="person-glyph">♙</span> Me
        </button>
        <button className={showCompleted ? 'toolbar-button active' : 'toolbar-button'} onClick={onToggleCompleted}>
          <span className="eye-glyph">◉</span> Show
        </button>
      </div>
    </header>
  )
}
