import { useContext, useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import { AdminViewContext } from './AdminLayout'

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
  const view = useContext(AdminViewContext)
  const navRef = useRef(null)

  useEffect(() => {
    const nav = navRef.current
    const active = nav?.querySelector('.admin-nav-link--on')
    if (active && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = active.offsetLeft - 8
  }, [])

  return (
    <nav className="admin-nav" aria-label="Admin sections" ref={navRef}>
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
      {view && (
        <button type="button" className="admin-nav-link admin-view-toggle" aria-pressed={view.fullScreen} onClick={view.toggleFullScreen}>
          {view.fullScreen ? 'Show overview' : 'Full screen'}
        </button>
      )}
    </nav>
  )
}
