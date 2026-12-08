const navItems = [
  ['home', 'Overview'],
  ['task', 'My Tasks'],
  ['chart', 'Insights'],
  ['folder', 'Projects'],
  ['more', 'More'],
]

function Icon({ name }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z" /></>,
    task: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
    chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
    folder: <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4L7.5 15a8 8 0 0 1 0-1.9L6.1 12l1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 1.9Z" /></>,
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name] || paths.more}</svg>
}

export default function Sidebar({ activeNav, onNavChange }) {
  return (
    <aside className="sidebar" aria-label="Workspace navigation">
      <button className="workspace-mark" aria-label="TaskFlow workspace">
        <span />
      </button>
      <nav className="nav-list" aria-label="Main navigation">
        {navItems.map(([icon, label], index) => (
          <button
            key={label}
            className={`nav-item${activeNav === label ? ' active' : ''}${index === 0 ? ' nav-home' : ''}`}
            title={label}
            aria-label={label}
            onClick={() => onNavChange(label)}
          >
            <Icon name={icon} />
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <button className="nav-item" title="Settings" aria-label="Settings">
          <Icon name="settings" />
        </button>
        <button className="profile-avatar" title="Jordan Davis">JD</button>
      </div>
    </aside>
  )
}
