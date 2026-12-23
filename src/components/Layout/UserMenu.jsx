import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useStudentSession } from '../../contexts/StudentSessionContext'

export default function UserMenu() {
  const { displayName, avatarUrl, user, role, signOut } = useAuth()
  const { student, signOutStudent } = useStudentSession()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)

  const isStudentOnly = !user && Boolean(student)
  const shownName = isStudentOnly ? student.fullName : displayName
  const shownPhoto = isStudentOnly ? student.photoUrl : avatarUrl
  const shownSub = isStudentOnly ? student.mobile : user?.email
  const isAdmin = role === 'admin'

  useEffect(() => {
    if (!open) return undefined

    function onPointer(e) {
      if (!wrapRef.current?.contains(e.target)) setOpen(false)
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const initial = (shownName || user?.email || 'S').slice(0, 1).toUpperCase()

  function handleSignOut() {
    setOpen(false)
    if (isStudentOnly) {
      signOutStudent()
      navigate('/login', { replace: true })
      return
    }
    signOut()
  }

  return (
    <div className="user-menu" ref={wrapRef}>
      <button
        type="button"
        className="user-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {shownPhoto ? (
          <img src={shownPhoto} alt="" className="header-avatar" />
        ) : (
          <span className="header-avatar-fallback" aria-hidden="true">
            {initial}
          </span>
        )}
        <span className="user-menu-name">{shownName || 'Student'}</span>
        <span className="user-menu-chevron" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <div className="user-menu-panel" role="menu">
          <div className="user-menu-identity">
            {shownPhoto ? (
              <img src={shownPhoto} alt="" className="user-menu-avatar-lg" />
            ) : (
              <span className="user-menu-avatar-lg fallback">{initial}</span>
            )}
            <div>
              <div className="user-menu-display">{shownName || 'Student'}</div>
              <div className="user-menu-email">{shownSub}</div>
              {role && <div className="user-menu-role">{role}</div>}
            </div>
          </div>
          {!isStudentOnly && (
            <button
              type="button"
              role="menuitem"
              className="user-menu-item"
              onClick={() => {
                setOpen(false)
                navigate('/profile')
              }}
            >
              My profile
            </button>
          )}
          {isStudentOnly && (
            <button
              type="button"
              role="menuitem"
              className="user-menu-item"
              onClick={() => {
                setOpen(false)
                navigate('/my-progress')
              }}
            >
              My progress
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              role="menuitem"
              className="user-menu-item"
              onClick={() => {
                setOpen(false)
                navigate('/admin/progress')
              }}
            >
              Student progress
            </button>
          )}
          <button type="button" role="menuitem" className="user-menu-item" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
