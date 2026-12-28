import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useStudentSession } from '../../contexts/StudentSessionContext'

const LINKS = [
  { to: '/my-progress', label: 'My Progress', short: 'Progress' },
  { to: '/practice', label: 'Learn & Practise', short: 'Practise' },
  { to: '/my-corrections', label: 'My Corrections', short: 'Corrections' },
  { to: '/profile', label: 'My Profile', short: 'Profile' },
]

export default function StudentNav() {
  const { user } = useAuth()
  const { student } = useStudentSession()
  const { pathname } = useLocation()
  if (user || !student || !LINKS.some((link) => link.to === pathname)) return null

  return (
    <nav className="student-nav" aria-label="Student sections">
      {LINKS.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          aria-label={link.label}
          className={({ isActive }) => `student-nav-link${isActive ? ' student-nav-link--on' : ''}`}
        >
          <span className="student-nav-long">{link.label}</span>
          <span className="student-nav-short">{link.short}</span>
        </NavLink>
      ))}
    </nav>
  )
}
