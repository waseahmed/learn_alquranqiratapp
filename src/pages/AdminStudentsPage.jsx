import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, useOutletContext } from 'react-router-dom'
import Header from '../components/Layout/Header'
import AdminNav from '../components/Progress/AdminNav'
import EditStudentModal from '../components/Progress/EditStudentModal'
import { useAuth } from '../contexts/AuthContext'
import {
  adminListStudents,
  adminSetStudentLogin,
  adminSetStudentStatus,
  studentPhotoUrl,
} from '../services/studentPortal'

const FILTERS = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
]

function ageFrom(dob) {
  if (!dob) return ''
  const d = new Date(dob)
  const diff = Date.now() - d.getTime()
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000))
}

export default function AdminStudentsPage() {
  const { onMenuToggle, menuCollapsed } = useOutletContext()
  const { role, loading } = useAuth()
  const [rows, setRows] = useState([])
  const [filter, setFilter] = useState('pending')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [fetching, setFetching] = useState(true)
  const [editing, setEditing] = useState(null)

  const load = useCallback(async () => {
    setFetching(true)
    const { data, error: listError } = await adminListStudents()
    setFetching(false)
    if (listError) setError(listError.message || 'Could not load students.')
    else {
      setError('')
      setRows(data)
    }
  }, [])

  useEffect(() => {
    if (role === 'admin') load()
  }, [role, load])

  const visible = useMemo(
    () => (filter === 'all' ? rows : rows.filter((r) => r.status === filter)),
    [rows, filter],
  )

  const pendingCount = rows.filter((r) => r.status === 'pending').length

  async function setStatus(id, status) {
    setBusyId(id)
    const { error: statusError } = await adminSetStudentStatus(id, status)
    setBusyId(null)
    if (statusError) {
      setError(statusError.message || 'Update failed.')
      return
    }
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)))
  }

  async function toggleLogin(row) {
    const next = row.login_enabled === false
    setBusyId(row.id)
    const { error: toggleError } = await adminSetStudentLogin(row.id, next)
    setBusyId(null)
    if (toggleError) {
      setError(toggleError.message || 'Update failed.')
      return
    }
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, login_enabled: next } : r)))
  }

  if (loading) return null
  if (role !== 'admin') return <Navigate to="/practice" replace />

  return (
    <section className="guide admin-students">
      <Header
        title="Registrations"
        subtitle="Approve registrations and control who can sign in"
        onMenuToggle={onMenuToggle}
        menuCollapsed={menuCollapsed}
      />
      <AdminNav pendingCount={pendingCount} />
        <div className="admin-students-filters" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`login-tab${filter === f.id ? ' login-tab--on' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
              {f.id === 'pending' && pendingCount > 0 ? ` (${pendingCount})` : ''}
            </button>
          ))}
          <button type="button" className="btn ghost" onClick={load} disabled={fetching}>
            Refresh
          </button>
        </div>

        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}

        {visible.length === 0 && !fetching ? (
          <p className="live-muted">No students in this list.</p>
        ) : (
          <ul className="admin-students-list">
            {visible.map((s) => {
              const photo = studentPhotoUrl(s.photo_path)
              return (
                <li key={s.id} className="admin-student-card">
                  {photo ? (
                    <img src={photo} alt="" className="admin-student-photo" />
                  ) : (
                    <span className="admin-student-photo admin-student-photo--empty" aria-hidden>
                      {(s.full_name || 'S').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="admin-student-body">
                    <strong>{s.full_name}</strong>
                    <span className={`admin-status admin-status--${s.status}`}>{s.status}</span>
                    <p className="admin-student-meta">
                      {s.mobile} · DOB {s.date_of_birth}
                      {s.date_of_birth ? ` (${ageFrom(s.date_of_birth)} yrs)` : ''}
                    </p>
                    <p className="admin-student-meta">
                      {s.is_hafiz
                        ? 'Hafiz'
                        : s.completed_paras?.length
                          ? `Hifz paras: ${s.completed_paras.join(', ')}`
                          : 'Not a Hafiz · no paras yet'}
                      {s.mentor_name ? ` · Mentor: ${s.mentor_name}` : ''}
                    </p>
                  </div>
                  <div className="admin-student-actions">
                    <button
                      type="button"
                      className="btn ghost admin-student-edit-btn"
                      disabled={busyId === s.id}
                      onClick={() => setEditing(s)}
                    >
                      Edit
                    </button>
                    {s.status === 'approved' && (
                      <label className="login-switch" title="Allow this student to sign in">
                        <input
                          type="checkbox"
                          checked={s.login_enabled !== false}
                          disabled={busyId === s.id}
                          onChange={() => toggleLogin(s)}
                        />
                        <span className="login-switch-track" aria-hidden />
                        <span className="login-switch-text">
                          {s.login_enabled !== false ? 'Login on' : 'Login off'}
                        </span>
                      </label>
                    )}
                    {s.status !== 'approved' && (
                      <button
                        type="button"
                        className="btn primary"
                        disabled={busyId === s.id}
                        onClick={() => setStatus(s.id, 'approved')}
                      >
                        Approve
                      </button>
                    )}
                    {s.status !== 'rejected' && (
                      <button
                        type="button"
                        className="btn ghost"
                        disabled={busyId === s.id}
                        onClick={() => setStatus(s.id, 'rejected')}
                      >
                        {s.status === 'approved' ? 'Revoke' : 'Reject'}
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}

      {editing && (
        <EditStudentModal
          key={editing.id}
          student={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            setRows((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)))
            setEditing(null)
          }}
          onDeleted={(id) => {
            setRows((prev) => prev.filter((r) => r.id !== id))
            setEditing(null)
          }}
        />
      )}
    </section>
  )
}
