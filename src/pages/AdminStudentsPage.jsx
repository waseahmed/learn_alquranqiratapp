import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, useOutletContext } from 'react-router-dom'
import Header from '../components/Layout/Header'
import { useAuth } from '../contexts/AuthContext'
import {
  adminListStudents,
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

  if (loading) return null
  if (role !== 'admin') return <Navigate to="/practice" replace />

  return (
    <section className="guide admin-students">
      <Header
        title="Manage students"
        subtitle="Approve registrations and review the student list"
        onMenuToggle={onMenuToggle}
        menuCollapsed={menuCollapsed}
      />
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
                    </p>
                  </div>
                  <div className="admin-student-actions">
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
    </section>
  )
}
