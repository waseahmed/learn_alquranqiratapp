import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Layout/Header'
import AssessmentTable from '../components/Progress/AssessmentTable'
import ProgressSummary from '../components/Progress/ProgressSummary'
import ScoreTrend from '../components/Progress/ScoreTrend'
import StudentProgressPanel from '../components/Progress/StudentProgressPanel'
import TajweedInsights from '../components/Progress/TajweedInsights'
import { useStudentSession } from '../contexts/StudentSessionContext'
import {
  attendanceStats,
  attendanceStreak,
  focusAreas,
  formatScore,
  formatShortDate,
  groupByRound,
  nextSession,
  scoreTrend,
  scoredTimeline,
  strongestArea,
  summarizeSessions,
  weakestSessions,
} from '../services/assessment'
import { fetchStudentProgress } from '../services/studentPortal'

function TrendBadge({ delta }) {
  if (delta == null) return null
  if (Math.abs(delta) < 0.2) return <span className="mp-trend mp-trend--flat">→ Steady</span>
  return delta > 0 ? (
    <span className="mp-trend mp-trend--up">▲ Improving +{delta.toFixed(1)}</span>
  ) : (
    <span className="mp-trend mp-trend--down">▼ Dropped {delta.toFixed(1)}</span>
  )
}

function Overview({ summary, rounds, sessions, onSelectTab }) {
  const timeline = useMemo(() => scoredTimeline(sessions), [sessions])
  const weakest = useMemo(() => weakestSessions(sessions), [sessions])
  const delta = useMemo(() => scoreTrend(sessions), [sessions])

  return (
    <>
      <ProgressSummary summary={summary} />

      <div className="mp-grid">
        <div className="mp-card mp-card--wide">
          <div className="mp-card-head">
            <h3>Score trend</h3>
            <TrendBadge delta={delta} />
          </div>
          <ScoreTrend timeline={timeline} />
        </div>

        <div className="mp-card">
          <h3>Paras to revise</h3>
          {weakest.length === 0 ? (
            <p className="live-muted">Shown once your sessions are assessed.</p>
          ) : (
            <ul className="mp-revise">
              {weakest.map((s) => (
                <li key={s.id}>
                  <span>
                    <b>{s.assigned_para || `Session ${s.session_no}`}</b>
                    <small>
                      Round {s.round_no} · {formatShortDate(s.practice_date)}
                    </small>
                  </span>
                  <span className="mp-revise-score">{formatScore(s.avg)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <h3 className="mp-section-title">Rounds</h3>
      <div className="mp-rounds">
        {rounds.map((r) => {
          const pct = r.summary.total ? Math.round((r.summary.scored / r.summary.total) * 100) : 0
          return (
            <button key={r.roundNo} type="button" className="mp-round-card" onClick={() => onSelectTab(r.roundNo)}>
              <span className="mp-round-no">Round {r.roundNo}</span>
              <span className="mp-round-title">{r.title || 'Taraweeh plan'}</span>
              <span className="mp-round-stats">
                <span>
                  <b>
                    {r.summary.scored}/{r.summary.total}
                  </b>
                  sessions
                </span>
                <span>
                  <b>{formatScore(r.summary.overall)}</b>
                  average
                </span>
                <span>
                  <b>{r.summary.rakahs}</b>
                  rak&apos;ahs
                </span>
              </span>
              <span className="progress-bar" aria-hidden>
                <span style={{ width: `${pct}%` }} />
              </span>
              <span className="mp-round-open">View round →</span>
            </button>
          )
        })}
      </div>
    </>
  )
}

export default function MyProgressPage() {
  const { student } = useStudentSession()
  const [sessions, setSessions] = useState([])
  const [mentor, setMentor] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('overview')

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
  const rounds = useMemo(
    () => groupByRound(sessions).map((r) => ({ ...r, summary: summarizeSessions(r.sessions) })),
    [sessions],
  )
  const attendance = useMemo(() => attendanceStats(sessions), [sessions])
  const focus = useMemo(() => focusAreas(summary.perField), [summary])
  const strongest = useMemo(() => strongestArea(summary.perField), [summary])
  const next = useMemo(() => nextSession(sessions), [sessions])
  const streak = useMemo(() => attendanceStreak(sessions), [sessions])
  const activeRound = rounds.find((r) => r.roundNo === tab)

  function selectTab(value) {
    setTab(value)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <section className="guide my-progress">
      <Header title="My Progress" subtitle={mentor ? `Mentor: ${mentor}` : 'Taraweeh plan and mentor assessment'} />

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
      ) : (
        <div className="mp-layout">
          <StudentProgressPanel
            student={student}
            mentor={mentor}
            attendance={attendance}
            focus={focus}
            strongest={strongest}
            next={next}
            streak={streak}
            rounds={rounds}
            activeTab={tab}
            onSelectTab={selectTab}
          />

          <div className="mp-main">
            <TajweedInsights student={student} />
            {sessions.length === 0 ? (
              <p className="live-muted">
                Your Taraweeh plan has not been added yet. Your mentor will add it soon, in sha Allah.
              </p>
            ) : (
              <>
                <div className="mp-tabs" role="tablist" aria-label="Rounds">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'overview'}
                    className={`mp-tab${tab === 'overview' ? ' mp-tab--on' : ''}`}
                    onClick={() => setTab('overview')}
                  >
                    Overview
                  </button>
                  {rounds.map((r) => (
                    <button
                      key={r.roundNo}
                      type="button"
                      role="tab"
                      aria-selected={tab === r.roundNo}
                      className={`mp-tab${tab === r.roundNo ? ' mp-tab--on' : ''}`}
                      onClick={() => setTab(r.roundNo)}
                    >
                      Round {r.roundNo}
                      <small>
                        {r.summary.scored}/{r.summary.total}
                      </small>
                    </button>
                  ))}
                </div>

                {activeRound ? (
                  <div className="mp-round-view" key={activeRound.roundNo}>
                    <h3 className="assess-round-title">{activeRound.title || `Round ${activeRound.roundNo}`}</h3>
                    <ProgressSummary summary={activeRound.summary} />
                    <AssessmentTable sessions={activeRound.sessions} />
                  </div>
                ) : (
                  <Overview summary={summary} rounds={rounds} sessions={sessions} onSelectTab={selectTab} />
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
