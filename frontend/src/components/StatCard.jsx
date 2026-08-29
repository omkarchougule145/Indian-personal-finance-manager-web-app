export default function StatCard({ label, value, tone = 'default', hint }) {
  const toneClass = tone === 'green' ? 'text-green' : tone === 'red' ? 'text-red' : tone === 'amber' ? 'text-amber' : ''
  return (
    <div className="card stat-card">
      <span className="stat-label">{label}</span>
      <span className={`stat-value ${toneClass}`}>{value}</span>
      {hint && <span className="text-muted" style={{ fontSize: '0.8rem' }}>{hint}</span>}
    </div>
  )
}
