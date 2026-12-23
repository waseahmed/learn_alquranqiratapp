import { useCallback, useEffect, useState } from 'react'
import { Navigate, useOutletContext } from 'react-router-dom'
import Header from '../../components/Layout/Header'
import AdminNav from '../../components/Progress/AdminNav'
import AssessmentTable from '../../components/Progress/AssessmentTable'
import { useAuth } from '../../contexts/AuthContext'
import { shiftIso, todayIso } from '../../services/assessment'
import { adminSessionsOn } from '../../services/studentPortal'

export default function AdminDailyScoresPage() {
  const { onMenuToggle, menuCollapsed } = useOutletContext()
  const { role, loading } = useAuth()
  const [date, setDate] = useState(todayIso)
  const [sessions, setSessions] = useState([])
  const [error, setError] = useState('')
  const [fetching, setFetching] = useState(true)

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
  }, [])

  useEffect(() => {
    if (role === 'admin' && date) load(date)
  }, [role, date, load])

  function handleSaved(updated) {
    setSessions((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)))
  }

  if (loading) return null
  if (role !== 'admin') return <Navigate to="/practice" replace />

  const scored = sessions.filter((s) => s.scored_at).length

  return (
    <section className="guide admin-daily">
      <Header
        title="Daily scores"
        subtitle="Enter today's mentor assessment for every student"
        onMenuToggle={onMenuToggle}
        menuCollapsed={menuCollapsed}
      />
      <AdminNav />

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
          {fetching ? 'Loading…' : `${scored}/${sessions.length} scored`}
        </span>
      </div>

      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}

      {!fetching && sessions.length === 0 ? (
        <p className="live-muted">
          No sessions are planned for this date. Check the date or upload the Taraweeh plan.
        </p>
      ) : (
        <AssessmentTable sessions={sessions} editable showStudent onSaved={handleSaved} />
      )}
    </section>
  )
}
