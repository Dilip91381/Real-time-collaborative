export default function StatCard({ label, value, change, tone, icon }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}>
        {icon}
      </div>
      <div className="stat-content">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      {change && <small className={tone === 'yellow' ? 'change warning' : 'change'}>{change}</small>}
    </article>
  )
}
