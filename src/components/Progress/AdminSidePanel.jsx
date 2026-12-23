import { Link } from 'react-router-dom'
import { SCORE_FIELDS, SCORE_MAX, formatScore, formatShortDate } from '../../services/assessment'
import { attendanceRate, classTotals, mostAbsent, overallRanking } from '../../services/reports'
import { StudentChip } from './AssessmentTable'

function Ring({ rate, label }) {
  const r = 42
  const c = 2 * Math.PI * r
  const pct = rate ?? 0
  return (
    <svg className="sp-ring" viewBox="0 0 100 100" aria-hidden>
      <circle cx="50" cy="50" r={r} className="sp-ring-bg" />
      <circle cx="50" cy="50" r={r} className="sp-ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      <text x="50" y="47" className="sp-ring-value">
        {rate == null ? '–' : `${Math.round(pct * 100)}%`}
      </text>
      <text x="50" y="63" className="sp-ring-label">
        {label}
      </text>
    </svg>
  )
}

export default function AdminSidePanel({ stats, loading }) {
  const students = stats?.students || []
  const totals = classTotals(students)
  const absent = mostAbsent(students, 4)
  const today = stats?.today_sessions || { planned: 0, scored: 0 }
  const todayPct = today.planned ? (today.scored / today.planned) * 100 : 0
  const fields = SCORE_FIELDS.map((f) => ({ ...f, value: totals.perField[f.key] }))
  const weakest = fields.filter((f) => f.value != null).sort((a, b) => a.value - b.value)[0]
  const leader = overallRanking(students)[0]

  return (
    <aside className="sp-panel ap-panel">
      <Link to="/admin/progress" className="sp-brand" aria-label="Admin home">
        <img src={`${import.meta.env.BASE_URL}aqqa-logo.png`} alt="" />
        <span>
          <strong>AQQA Admin</strong>
          <small>Taraweeh progress</small>
        </span>
      </Link>

      {loading && !stats ? (
        <div className="sp-card">
          <p className="live-muted">Loading overview…</p>
        </div>
      ) : (
        <>
          <Link to="/admin/scores" className="sp-card ap-today">
            <span className="sp-label">Today {stats?.today ? `· ${formatShortDate(stats.today)}` : ''}</span>
            {today.planned ? (
              <>
                <strong>
                  {today.scored}/{today.planned} sessions scored
                </strong>
                <span className="sp-round-bar" aria-hidden>
                  <span style={{ width: `${todayPct}%` }} />
                </span>
                <small>{today.planned - today.scored > 0 ? 'Enter remaining scores →' : 'All done for today ✓'}</small>
              </>
            ) : (
              <small>No sessions planned today.</small>
            )}
          </Link>

          <Link to="/admin/attendance" className="sp-card ap-today">
            <span className="sp-label">Attendance today</span>
            {today.planned ? (
              <>
                <strong>
                  {today.marked ?? today.scored}/{today.planned} marked
                </strong>
                <small>Take attendance →</small>
              </>
            ) : (
              <small>No sessions planned today.</small>
            )}
          </Link>

          {stats?.pending > 0 && (
            <Link to="/admin/students" className="sp-card ap-pending">
              <strong>{stats.pending} registration(s)</strong>
              <small>waiting for approval →</small>
            </Link>
          )}

          <div className="sp-card sp-attendance">
            <Ring rate={totals.rate} label="attendance" />
            <ul className="sp-att-list">
              <li>
                <span className="sp-dot sp-dot--ok" /> Attended <b>{totals.attended}</b>
              </li>
              <li>
                <span className="sp-dot sp-dot--miss" /> Missed <b>{totals.missed}</b>
              </li>
              <li>
                <span className="sp-dot sp-dot--next" /> Students <b>{students.length}</b>
              </li>
            </ul>
          </div>

          {absent.length > 0 && (
            <div className="sp-card">
              <span className="sp-label">Needs attention</span>
              <ul className="ap-list">
                {absent.map((s) => (
                  <li key={s.id}>
                    <Link to={`/admin/progress/${s.id}`}>
                      <StudentChip name={s.full_name} photoPath={s.photo_path} size={26} />
                    </Link>
                    <span className="ap-miss" title="Missed sessions">
                      {s.missed} missed
                      {attendanceRate(s) != null ? ` · ${Math.round(attendanceRate(s) * 100)}%` : ''}
                    </span>
                  </li>
                ))}
              </ul>
              <Link to="/admin/reports" className="ap-more">
                Full attendance report →
              </Link>
            </div>
          )}

          <div className="sp-card">
            <span className="sp-label">Class averages</span>
            {fields.map((f) => (
              <div key={f.key} className={`sp-focus-row ap-field${weakest?.key === f.key ? ' ap-field--weak' : ''}`}>
                <span>
                  <b>{f.short}</b> {f.label}
                </span>
                <span className="sp-focus-bar" aria-hidden>
                  <span style={{ width: `${f.value == null ? 0 : (f.value / SCORE_MAX) * 100}%` }} />
                </span>
                <span className="sp-focus-val">{formatScore(f.value)}</span>
              </div>
            ))}
            {weakest && (
              <p className="sp-strong">
                Class needs most work on <b>{weakest.label}</b>.
              </p>
            )}
          </div>

          {leader && (
            <Link to={`/admin/progress/${leader.id}`} className="sp-card ap-leader">
              <span className="sp-label">Top performer</span>
              <StudentChip name={leader.full_name} photoPath={leader.photo_path} size={34} />
              <small>
                Score {formatScore(leader.value)} · average {formatScore(leader.average)} with{' '}
                {Math.round(attendanceRate(leader) * 100)}% attendance
              </small>
            </Link>
          )}
        </>
      )}
    </aside>
  )
}
