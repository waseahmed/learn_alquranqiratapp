import { NavLink } from 'react-router-dom'

const LINKS = [
  { to: '/admin/progress', label: 'Student progress' },
  { to: '/admin/attendance', label: 'Attendance' },
  { to: '/admin/scores', label: 'Daily scores' },
  { to: '/admin/corrections', label: 'Corrections' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/compare', label: 'Compare' },
  { to: '/admin/import', label: 'Import & templates' },
  { to: '/admin/students', label: 'Registrations' },
]

export default function AdminNav({ pendingCount = 0 }) {
  return (
    <nav className="admin-nav" aria-label="Admin sections">
      {LINKS.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          className={({ isActive }) => `admin-nav-link${isActive ? ' admin-nav-link--on' : ''}`}
        >
          {l.label}
          {l.to === '/admin/students' && pendingCount > 0 ? (
            <span className="admin-nav-badge">{pendingCount}</span>
          ) : null}
        </NavLink>
      ))}
    </nav>
  )
}
