import { Link } from 'react-router-dom'
import { SCORE_MAX, formatScore, formatShortDate } from '../../services/assessment'

function AttendanceRing({ rate }) {
  const r = 42
  const c = 2 * Math.PI * r
  const pct = rate == null ? 0 : rate
  return (
    <svg className="sp-ring" viewBox="0 0 100 100" aria-hidden>
      <circle cx="50" cy="50" r={r} className="sp-ring-bg" />
      <circle
        cx="50"
        cy="50"
        r={r}
        className="sp-ring-fg"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
      />
      <text x="50" y="47" className="sp-ring-value">
        {rate == null ? '–' : `${Math.round(pct * 100)}%`}
      </text>
      <text x="50" y="63" className="sp-ring-label">
        attendance
      </text>
    </svg>
  )
}

export default function StudentProgressPanel({
  student,
  mentor,
  attendance,
  focus,
  strongest,
  next,
  streak,
  rounds,
  activeTab,
  onSelectTab,
}) {
  return (
    <aside className="sp-panel">
      <Link to="/home" className="sp-brand" aria-label="Back to home">
        <img src={`${import.meta.env.BASE_URL}aqqa-logo.png`} alt="" />
        <span>
          <strong>AQQA Learn</strong>
          <small>My Taraweeh journey</small>
        </span>
      </Link>

      <div className="sp-card sp-me">
        {student?.photoUrl ? (
          <img src={student.photoUrl} alt="" className="sp-me-photo" />
        ) : (
          <span className="sp-me-photo sp-me-photo--empty" aria-hidden>
            {(student?.fullName || 'S').slice(0, 1).toUpperCase()}
          </span>
        )}
        <div>
          <strong>{student?.fullName}</strong>
          {mentor && <small>Mentor: {mentor}</small>}
        </div>
      </div>

      <div className="sp-card sp-attendance">
        <AttendanceRing rate={attendance.rate} />
        <ul className="sp-att-list">
          <li>
            <span className="sp-dot sp-dot--ok" /> Attended <b>{attendance.attended}</b>
          </li>
          <li>
            <span className="sp-dot sp-dot--miss" /> Missed <b>{attendance.missed}</b>
          </li>
          <li>
            <span className="sp-dot sp-dot--next" /> Upcoming <b>{attendance.upcoming}</b>
          </li>
        </ul>
      </div>

      {streak > 0 && (
        <div className="sp-card sp-streak">
          <span className="sp-streak-flame" aria-hidden>
            🔥
          </span>
          <div>
            <strong>{streak} in a row</strong>
            <small>sessions attended without a miss</small>
          </div>
        </div>
      )}

      {next && (
        <div className="sp-card sp-next">
          <span className="sp-label">Next session</span>
          <strong>{next.assigned_para || `Session ${next.session_no}`}</strong>
          <small>
            {formatShortDate(next.practice_date)}
            {next.taraweeh_session ? ` · ${next.taraweeh_session}` : ''}
            {next.safha_range ? ` · Saffa ${next.safha_range}` : ''}
          </small>
        </div>
      )}

      {focus.length > 0 && (
        <div className="sp-card sp-focus">
          <span className="sp-label">Concentrate on</span>
          {focus.map((f) => (
            <div key={f.key} className="sp-focus-row">
              <span>
                <b>{f.short}</b> {f.label}
              </span>
              <span className="sp-focus-bar" aria-hidden>
                <span style={{ width: `${(f.value / SCORE_MAX) * 100}%` }} />
              </span>
              <span className="sp-focus-val">{formatScore(f.value)}</span>
            </div>
          ))}
          {strongest && (
            <p className="sp-strong">
              ⭐ Strongest: <b>{strongest.label}</b> ({formatScore(strongest.value)})
            </p>
          )}
        </div>
      )}

      {rounds.length > 0 && (
        <div className="sp-card sp-rounds">
          <span className="sp-label">Round by round</span>
          {rounds.map((r) => {
            const pct = r.summary.total ? (r.summary.scored / r.summary.total) * 100 : 0
            const active = activeTab === r.roundNo
            return (
              <button
                key={r.roundNo}
                type="button"
                className={`sp-round${active ? ' sp-round--on' : ''}`}
                onClick={() => onSelectTab(r.roundNo)}
              >
                <span className="sp-round-head">
                  <b>Round {r.roundNo}</b>
                  <span>{formatScore(r.summary.overall)}</span>
                </span>
                <span className="sp-round-bar" aria-hidden>
                  <span style={{ width: `${pct}%` }} />
                </span>
                <small>
                  {r.summary.scored}/{r.summary.total} sessions
                  {pct >= 100 ? ' · complete ✓' : ''}
                </small>
              </button>
            )
          })}
        </div>
      )}

      <Link to="/practice" className="sp-practice-link">
        📖 Learn &amp; practise Quran →
      </Link>
    </aside>
  )
}
