import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import Header from '../../components/Layout/Header'
import AdminNav from '../../components/Progress/AdminNav'
import { StudentChip } from '../../components/Progress/AssessmentTable'
import { ATTENDANCE_STATUSES, formatShortDate, shiftIso, todayIso } from '../../services/assessment'
import { adminSaveAttendance, adminSessionsOn } from '../../services/studentPortal'

// Status shown for a row: the user's pick, else what is already stored,
// else "present" when the mentor has already scored the session.
function currentStatus(session, draft) {
  if (Object.prototype.hasOwnProperty.call(draft, session.id)) return draft[session.id]
  return session.attendance ?? (session.scored_at ? 'present' : null)
}

export default function AdminAttendancePage() {
  const { menuCollapsed, adminStats, refreshAdminStats } = useOutletContext()
  const [date, setDate] = useState(todayIso)
  const [sessions, setSessions] = useState([])
  const [draft, setDraft] = useState({})
  const [mentor, setMentor] = useState('all')
  const [query, setQuery] = useState('')
  const [fetching, setFetching] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async (day) => {
    setFetching(true)
    const { data, error: loadError } = await adminSessionsOn(day)
    setFetching(false)
    if (loadError) {
      setError(loadError.message || 'Could not load sessions.')
      return
    }
    setError('')
    setSessions(data)
    setDraft({})
  }, [])

  useEffect(() => {
    setNotice('')
    load(date)
  }, [date, load])

  const mentors = useMemo(
    () => [...new Set(sessions.map((s) => s.mentor_name).filter(Boolean))].sort(),
    [sessions],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sessions.filter(
      (s) =>
        (mentor === 'all' || s.mentor_name === mentor) &&
        (!q || (s.full_name || '').toLowerCase().includes(q)),
    )
  }, [sessions, mentor, query])

  const counts = useMemo(() => {
    const c = { present: 0, late: 0, absent: 0, excused: 0, unmarked: 0 }
    for (const s of sessions) {
      const st = currentStatus(s, draft)
      if (st) c[st] += 1
      else c.unmarked += 1
    }
    return c
  }, [sessions, draft])

  const changed = Object.keys(draft).filter((id) => {
    const s = sessions.find((x) => x.id === id)
    return s && draft[id] !== (s.attendance ?? null)
  })

  function pick(session, status) {
    setNotice('')
    setDraft((d) => {
      const next = { ...d }
      const now = currentStatus(session, d)
      // Clicking the active status again clears it.
      next[session.id] = now === status ? null : status
      return next
    })
  }

  function markAll(status, onlyUnmarked) {
    setNotice('')
    setDraft((d) => {
      const next = { ...d }
      for (const s of visible) {
        if (onlyUnmarked && currentStatus(s, d)) continue
        next[s.id] = status
      }
      return next
    })
  }

  async function save() {
    if (!changed.length) return
    setSaving(true)
    setError('')
    const rows = changed.map((id) => ({ id, status: draft[id] }))
    const { error: saveError } = await adminSaveAttendance(rows)
    setSaving(false)
    if (saveError) {
      setError(saveError.message || 'Could not save attendance.')
      return
    }
    setSessions((prev) =>
      prev.map((s) => (changed.includes(s.id) ? { ...s, attendance: draft[s.id] } : s)),
    )
    setDraft({})
    setNotice(`Attendance saved for ${rows.length} student${rows.length === 1 ? '' : 's'} ✓`)
    refreshAdminStats?.()
  }

  const marked = sessions.length - counts.unmarked

  return (
    <section className="guide admin-attendance">
      <Header
        title="Attendance"
        subtitle="Pick a date and mark who was present"
        menuCollapsed={menuCollapsed}
      />
      <AdminNav pendingCount={adminStats?.pending || 0} />

      <div className="admin-toolbar">
        <button type="button" className="btn ghost" onClick={() => setDate((d) => shiftIso(d, -1))}>
          ‹ Previous day
        </button>
        <input
          type="date"
          className="admin-date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
        <button type="button" className="btn ghost" onClick={() => setDate((d) => shiftIso(d, 1))}>
          Next day ›
        </button>
        {date !== todayIso() && (
          <button type="button" className="btn ghost" onClick={() => setDate(todayIso())}>
            Today
          </button>
        )}
        <span className="admin-daily-count">
          {fetching ? 'Loading…' : `${marked}/${sessions.length} marked · ${formatShortDate(date)}`}
        </span>
      </div>

      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}

      {!fetching && sessions.length === 0 ? (
        <p className="live-muted">
          No sessions are planned for this date, so there is nobody to mark. Check the date or upload the
          Taraweeh plan.
        </p>
      ) : (
        <>
          <div className="att-summary">
            <span className="att-pill att-pill--present">Present {counts.present}</span>
            <span className="att-pill att-pill--late">Late {counts.late}</span>
            <span className="att-pill att-pill--absent">Absent {counts.absent}</span>
            <span className="att-pill att-pill--excused">Excused {counts.excused}</span>
            <span className="att-pill">Not marked {counts.unmarked}</span>
          </div>

          <div className="admin-toolbar att-tools">
            <input
              type="search"
              className="att-search"
              placeholder="Search student…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {mentors.length > 0 && (
              <label className="rp-filter">
                Mentor
                <select value={mentor} onChange={(e) => setMentor(e.target.value)}>
                  <option value="all">All mentors</option>
                  {mentors.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button type="button" className="btn ghost" onClick={() => markAll('present', true)}>
              Mark unmarked present
            </button>
            <button type="button" className="btn ghost" onClick={() => markAll('present', false)}>
              Mark all present
            </button>
          </div>

          <div className="assess-wrap">
            <table className="assess-table att-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Mentor</th>
                  <th>Assigned para</th>
                  <th>Attendance</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => {
                  const status = currentStatus(s, draft)
                  const dirty = Object.prototype.hasOwnProperty.call(draft, s.id) && draft[s.id] !== (s.attendance ?? null)
                  return (
                    <tr key={s.id} className={dirty ? 'att-row--dirty' : ''}>
                      <td className="assess-student">
                        <Link to={`/admin/progress/${s.student_id}`} className="rp-student">
                          <StudentChip name={s.full_name} photoPath={s.photo_path} />
                        </Link>
                      </td>
                      <td>{s.mentor_name || '–'}</td>
                      <td className="assess-para">{s.assigned_para || '–'}</td>
                      <td>
                        <div className="att-seg" role="group" aria-label={`Attendance for ${s.full_name}`}>
                          {ATTENDANCE_STATUSES.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              className={`att-opt att-opt--${opt.value}${status === opt.value ? ' att-opt--on' : ''}`}
                              aria-pressed={status === opt.value}
                              onClick={() => pick(s, opt.value)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        {!Object.prototype.hasOwnProperty.call(draft, s.id) && !s.attendance && s.scored_at && (
                          <small className="att-hint">Scored, counted present</small>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="att-savebar">
            <span>{notice || (changed.length ? `${changed.length} unsaved change${changed.length === 1 ? '' : 's'}` : 'No unsaved changes')}</span>
            <button type="button" className="btn primary" disabled={!changed.length || saving} onClick={save}>
              {saving ? 'Saving…' : 'Save attendance'}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
