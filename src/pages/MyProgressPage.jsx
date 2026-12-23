import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import Header from '../components/Layout/Header'
import AssessmentTable from '../components/Progress/AssessmentTable'
import ProgressSummary from '../components/Progress/ProgressSummary'
import { useStudentSession } from '../contexts/StudentSessionContext'
import { groupByRound, summarizeSessions } from '../services/assessment'
import { fetchStudentProgress } from '../services/studentPortal'

export default function MyProgressPage() {
  const { onMenuToggle, menuCollapsed } = useOutletContext()
  const { student } = useStudentSession()
  const [sessions, setSessions] = useState([])
  const [mentor, setMentor] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!student?.id) {
      setLoading(false)
      return
    }
    let cancelled = false
    fetchStudentProgress(student.id, student.mobile).then(({ data, error: loadError }) => {
      if (cancelled) return
      setLoading(false)
      if (loadError) {
        setError(loadError.message || 'Could not load your progress.')
        return
      }
      setSessions(data?.sessions || [])
      setMentor(data?.student?.mentor_name || '')
    })
    return () => {
      cancelled = true
    }
  }, [student?.id, student?.mobile])

  const summary = useMemo(() => summarizeSessions(sessions), [sessions])
  const rounds = useMemo(() => groupByRound(sessions), [sessions])

  return (
    <section className="guide my-progress">
      <Header
        title="My Progress"
        subtitle={mentor ? `Mentor: ${mentor}` : 'Taraweeh plan and mentor assessment'}
        onMenuToggle={onMenuToggle}
        menuCollapsed={menuCollapsed}
      />

      {!student ? (
        <p className="live-muted">
          My Progress is for students who sign in with their mobile number.{' '}
          <Link to="/practice">Go to practice</Link>
        </p>
      ) : loading ? (
        <p className="live-muted">Loading your progress…</p>
      ) : error ? (
        <p className="login-error" role="alert">
          {error}
        </p>
      ) : sessions.length === 0 ? (
        <p className="live-muted">
          Your Taraweeh plan has not been added yet. Your mentor will add it soon, in sha Allah.
        </p>
      ) : (
        <>
          <ProgressSummary summary={summary} />
          {rounds.map((r) => (
            <div key={r.roundNo} className="assess-round">
              <h3 className="assess-round-title">{r.title || `Round ${r.roundNo}`}</h3>
              <AssessmentTable sessions={r.sessions} />
            </div>
          ))}
        </>
      )}
    </section>
  )
}
