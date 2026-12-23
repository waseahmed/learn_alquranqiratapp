import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useOutletContext } from 'react-router-dom'
import Header from '../../components/Layout/Header'
import AdminNav from '../../components/Progress/AdminNav'
import EditStudentModal from '../../components/Progress/EditStudentModal'
import { StudentChip } from '../../components/Progress/AssessmentTable'
import { useAuth } from '../../contexts/AuthContext'
import { SCORE_FIELDS, SCORE_MAX, formatScore, formatShortDate } from '../../services/assessment'
import { adminProgressOverview, adminSetStudentLogin } from '../../services/studentPortal'

export default function AdminProgressPage() {
  const { onMenuToggle, menuCollapsed } = useOutletContext()
  const { role, loading } = useAuth()
  const [rows, setRows] = useState([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [fetching, setFetching] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [editing, setEditing] = useState(null)

  const load = useCallback(async () => {
    setFetching(true)
    const { data, error: loadError } = await adminProgressOverview()
    setFetching(false)
    if (loadError) setError(loadError.message || 'Could not load student progress.')
    else {
      setError('')
      setRows(data)
    }
  }, [])

  useEffect(() => {
    if (role === 'admin') load()
  }, [role, load])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (r) =>
        r.full_name?.toLowerCase().includes(q) ||
        r.mobile?.includes(q) ||
        r.mentor_name?.toLowerCase().includes(q),
    )
  }, [rows, search])

  const stats = useMemo(() => {
    const approved = rows.filter((r) => r.status === 'approved')
    const scoredAvgs = rows.map((r) => r.avg_overall).filter((v) => v != null)
    return {
      students: approved.length,
      pending: rows.filter((r) => r.status === 'pending').length,
      loginOff: approved.filter((r) => !r.login_enabled).length,
      scored: rows.reduce((n, r) => n + (r.sessions_scored || 0), 0),
      planned: rows.reduce((n, r) => n + (r.sessions_total || 0), 0),
      avg: scoredAvgs.length ? scoredAvgs.reduce((a, b) => a + Number(b), 0) / scoredAvgs.length : null,
    }
  }, [rows])

  async function toggleLogin(row) {
    setBusyId(row.id)
    const next = !row.login_enabled
    const { error: toggleError } = await adminSetStudentLogin(row.id, next)
    setBusyId(null)
    if (toggleError) {
      setError(toggleError.message || 'Could not update login.')
      return
    }
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, login_enabled: next } : r)))
  }

  if (loading) return null
  if (role !== 'admin') return <Navigate to="/practice" replace />

  return (
    <section className="guide admin-progress">
      <Header
        title="Student progress"
        subtitle="Overview of every student's Taraweeh plan and mentor scores"
        onMenuToggle={onMenuToggle}
        menuCollapsed={menuCollapsed}
      />
      <AdminNav pendingCount={stats.pending} />

      <div className="progress-stats">
        <div className="progress-stat">
          <span className="progress-stat-value">{stats.students}</span>
          <span className="progress-stat-label">Approved students</span>
        </div>
        <div className="progress-stat">
          <span className="progress-stat-value">{stats.pending}</span>
          <span className="progress-stat-label">Awaiting approval</span>
        </div>
        <div className="progress-stat">
          <span className="progress-stat-value">
            {stats.scored}/{stats.planned}
          </span>
          <span className="progress-stat-label">Sessions assessed</span>
        </div>
        <div className="progress-stat">
          <span className="progress-stat-value">{formatScore(stats.avg)}</span>
          <span className="progress-stat-label">Class average (/{SCORE_MAX})</span>
        </div>
      </div>

      <div className="admin-toolbar">
        <input
          className="search admin-search"
          placeholder="Search name, mobile or mentor…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="button" className="btn ghost" onClick={load} disabled={fetching}>
          {fetching ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}

      {visible.length === 0 && !fetching ? (
        <p className="live-muted">No students yet. Approve registrations or import students.</p>
      ) : (
        <ul className="progress-list">
          {visible.map((r) => {
            const pct = r.sessions_total ? Math.round((r.sessions_scored / r.sessions_total) * 100) : 0
            return (
              <li key={r.id} className={`progress-card${r.login_enabled ? '' : ' progress-card--off'}`}>
                <Link to={`/admin/progress/${r.id}`} className="progress-card-main">
                  <StudentChip name={r.full_name} photoPath={r.photo_path} size={44} />
                  <span className="progress-card-meta">
                    {r.mentor_name ? `Mentor: ${r.mentor_name}` : 'No mentor set'} · {r.mobile}
                    {r.status !== 'approved' && (
                      <span className={`admin-status admin-status--${r.status}`}>{r.status}</span>
                    )}
                  </span>
                </Link>

                <div className="progress-card-numbers">
                  <div>
                    <strong>
                      {r.sessions_scored}/{r.sessions_total}
                    </strong>
                    <span>sessions</span>
                    <span className="progress-bar" aria-hidden>
                      <span style={{ width: `${pct}%` }} />
                    </span>
                  </div>
                  <div>
                    <strong>{formatScore(r.avg_overall)}</strong>
                    <span>average</span>
                  </div>
                  <div className="progress-card-fields">
                    {SCORE_FIELDS.map((f) => (
                      <span key={f.key} title={f.label}>
                        {f.short} {formatScore(r[`avg_${f.short.toLowerCase()}`])}
                      </span>
                    ))}
                  </div>
                  <div className="progress-card-dates">
                    {r.last_scored_date && <span>Last: {formatShortDate(r.last_scored_date)}</span>}
                    {r.next_session_date && (
                      <span>
                        Next: {formatShortDate(r.next_session_date)}
                        {r.next_session_para ? ` · ${r.next_session_para}` : ''}
                      </span>
                    )}
                  </div>
                </div>

                <div className="progress-card-actions">
                  <label className="login-switch" title="Allow this student to sign in">
                    <input
                      type="checkbox"
                      checked={Boolean(r.login_enabled)}
                      disabled={busyId === r.id}
                      onChange={() => toggleLogin(r)}
                    />
                    <span className="login-switch-track" aria-hidden />
                    <span className="login-switch-text">{r.login_enabled ? 'Login on' : 'Login off'}</span>
                  </label>
                  <button
                    type="button"
                    className="btn ghost admin-student-edit-btn"
                    onClick={() => setEditing(r)}
                  >
                    Edit
                  </button>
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
