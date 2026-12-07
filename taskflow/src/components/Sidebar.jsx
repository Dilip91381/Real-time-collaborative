const navItems = [
  ['grid', 'Overview'],
  ['check', 'My Tasks'],
  ['calendar', 'Calendar'],
  ['folder', 'Projects'],
]

function Icon({ name }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    folder: <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>
}

export default function Sidebar({ activeNav, onNavChange }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark"><span /></div>
        <span>TaskFlow</span>
      </div>

      <nav className="nav-list" aria-label="Main navigation">
        {navItems.map(([icon, label]) => (
          <button
            key={label}
            className={activeNav === label ? 'nav-item active' : 'nav-item'}
            onClick={() => onNavChange(label)}
          >
            <Icon name={icon} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <button className="nav-item">
          <Icon name="grid" />
          <span>Settings</span>
        </button>
        <div className="profile">
          <div className="profile-avatar">JD</div>
          <div>
            <strong>Jordan Davis</strong>
            <small>jordan@example.com</small>
          </div>
        </div>
      </div>
    </aside>
  )
}
