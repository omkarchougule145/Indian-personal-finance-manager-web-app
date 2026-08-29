import { NavLink } from 'react-router-dom'

const links = [
  { to: '/', label: 'Dashboard', icon: '🏠' },
  { to: '/income', label: 'Income', icon: '💰' },
  { to: '/loans-dues', label: 'Loans & Dues', icon: '🏦' },
  { to: '/savings', label: 'Savings', icon: '🎯' },
  { to: '/mutual-funds', label: 'Mutual Funds', icon: '📈' },
  { to: '/expenses', label: 'Expenses', icon: '🧾' },
  { to: '/settings', label: 'Settings', icon: '⚙️' },
]

export default function Sidebar() {
  return (
    <nav className="sidebar">
      <div className="sidebar-brand">💸 My Finance</div>
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.to === '/'}
          className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
        >
          <span>{link.icon}</span>
          <span>{link.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
