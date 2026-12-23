import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import Header from '../../components/Layout/Header'
import AdminNav from '../../components/Progress/AdminNav'
import { StudentChip } from '../../components/Progress/AssessmentTable'
import { SCORE_FIELDS, SCORE_MAX, formatScore, todayIso } from '../../services/assessment'
import { downloadTable } from '../../services/portalExcel'
import {
  MIN_ASSESSED_FOR_RANKING,
  attendanceRate,
  bestAttendance,
  categoryRanking,
  classTotals,
  mostAbsent,
  movers,
  scoreDelta,
  weightedScore,
} from '../../services/reports'
import { adminStudentStats } from '../../services/studentPortal'

const MEDALS = ['🥇', '🥈', '🥉']

function pct(v) {
  return v == null ? '–' : `${Math.round(v * 100)}%`
}

function num(v) {
  return v == null ? null : Number(v)
}

function Delta({ value }) {
  if (value == null) return <span className="rp-muted">–</span>
  if (Math.abs(value) < 0.2) return <span className="rp-delta rp-delta--flat">→</span>
  return value > 0 ? (
    <span className="rp-delta rp-delta--up">▲ {value.toFixed(1)}</span>
  ) : (
    <span className="rp-delta rp-delta--down">▼ {Math.abs(value).toFixed(1)}</span>
  )
}

function RankScore({ s, tone }) {
  return (
    <span
      className="rp-rank-value rp-score"
      title={`Average ${formatScore(s.average)} × attendance ${pct(attendanceRate(s))} (${s.attended} of ${s.attended + s.missed} sessions)`}
    >
      <b className={tone}>{formatScore(s.value)}</b>
      <small>
        {formatScore(s.average)} · {pct(attendanceRate(s))}
      </small>
    </span>
  )
}

function StudentLink({ s, size = 26 }) {
  return (
    <Link to={`/admin/progress/${s.id}`} className="rp-student">
      <StudentChip name={s.full_name} photoPath={s.photo_path} size={size} />
    </Link>
  )
}

function RankCard({ title, hint, items, empty, render }) {
  return (
    <div className="rp-card">
      <h3>{title}</h3>
      {hint && <p className="rp-hint">{hint}</p>}
      {items.length === 0 ? (
        <p className="rp-muted">{empty}</p>
      ) : (
        <ol className="rp-rank">
          {items.map((s, i) => (
            <li key={s.id}>
              <span className="rp-rank-no">{i + 1}</span>
              <StudentLink s={s} />
              <span className="rp-rank-value">{render(s)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

const COLUMNS = [
  { key: 'full_name', label: 'Student', get: (s) => s.full_name?.toLowerCase() },
  { key: 'mentor_name', label: 'Mentor', get: (s) => s.mentor_name?.toLowerCase() || '' },
  { key: 'attended', label: 'Attended', get: (s) => s.attended },
  { key: 'missed', label: 'Missed', get: (s) => s.missed },
  { key: 'rate', label: 'Attendance', get: (s) => attendanceRate(s) ?? -1 },
  ...SCORE_FIELDS.map((f) => ({
    key: `avg_${f.short.toLowerCase()}`,
    label: f.short,
    title: f.label,
    get: (s) => num(s[`avg_${f.short.toLowerCase()}`]) ?? -1,
  })),
  { key: 'avg_overall', label: 'Avg', get: (s) => num(s.avg_overall) ?? -1 },
  {
    key: 'weighted',
    label: 'Score',
    title: 'Average × attendance rate',
    get: (s) => weightedScore(s.avg_overall, s) ?? -1,
  },
  { key: 'delta', label: 'Trend', get: (s) => scoreDelta(s) ?? -99 },
  { key: 'prompts', label: 'Prompts', get: (s) => s.prompts },
]

export default function AdminReportsPage() {
  const { menuCollapsed, adminStats } = useOutletContext()
  const [round, setRound] = useState('all')
  const [mentor, setMentor] = useState('all')
  const [data, setData] = useState(null)
  const [fetching, setFetching] = useState(true)
  const [error, setError] = useState('')
  const [sort, setSort] = useState({ key: 'rate', dir: 'asc' })

  useEffect(() => {
    let cancelled = false
    setFetching(true)
    adminStudentStats(round === 'all' ? null : Number(round), todayIso()).then(({ data: d, error: e }) => {
      if (cancelled) return
      setFetching(false)
      if (e) setError(e.message || 'Could not load reports.')
      else {
        setError('')
        setData(d)
      }
    })
    return () => {
      cancelled = true
    }
  }, [round])

  const allStudents = data?.students || []
  const rounds = data?.rounds || adminStats?.rounds || []
  const mentors = useMemo(
    () => [...new Set(allStudents.map((s) => s.mentor_name).filter(Boolean))].sort(),
    [allStudents],
  )
  const students = useMemo(
    () => (mentor === 'all' ? allStudents : allStudents.filter((s) => s.mentor_name === mentor)),
    [allStudents, mentor],
  )

  const totals = useMemo(() => classTotals(students), [students])
  const absent = useMemo(() => mostAbsent(students, 5), [students])
  const present = useMemo(() => bestAttendance(students, 5), [students])
  const mv = useMemo(() => movers(students, 3), [students])

  const sorted = useMemo(() => {
    const col = COLUMNS.find((c) => c.key === sort.key) || COLUMNS[0]
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...students].sort((a, b) => {
      const x = col.get(a)
      const y = col.get(b)
      if (typeof x === 'string' || typeof y === 'string') return String(x).localeCompare(String(y)) * dir
      return ((x ?? 0) - (y ?? 0)) * dir
    })
  }, [students, sort])

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'full_name' || key === 'mentor_name' ? 'asc' : 'desc' }))
  }

  function exportExcel() {
    const headers = [
      'Student',
      'Mentor',
      'Mobile',
      'Attended',
      'Missed',
      'Upcoming',
      'Attendance %',
      ...SCORE_FIELDS.map((f) => `${f.short} (${f.label})`),
      'Average',
      'Score (average × attendance)',
      'Trend (last 3 vs previous 3)',
      'Prompts',
    ]
    const rows = sorted.map((s) => [
      s.full_name,
      s.mentor_name || '',
      s.mobile,
      s.attended,
      s.missed,
      s.upcoming,
      attendanceRate(s) == null ? '' : Math.round(attendanceRate(s) * 100),
      ...SCORE_FIELDS.map((f) => num(s[`avg_${f.short.toLowerCase()}`]) ?? ''),
      num(s.avg_overall) ?? '',
      weightedScore(s.avg_overall, s) == null ? '' : Number(weightedScore(s.avg_overall, s).toFixed(2)),
      scoreDelta(s) == null ? '' : Number(scoreDelta(s).toFixed(2)),
      s.prompts,
    ])
    const label = round === 'all' ? 'all-rounds' : `round-${round}`
    downloadTable(`aqqa-student-report-${label}-${todayIso()}.xlsx`, 'Report', headers, rows)
  }

  return (
    <section className="guide admin-reports">
      <Header
        title="Reports"
        subtitle="Attendance, strengths and areas to improve across all students"
        menuCollapsed={menuCollapsed}
      />
      <AdminNav pendingCount={adminStats?.pending || 0} />

      <div className="admin-toolbar">
        <label className="rp-filter">
          Round
          <select value={round} onChange={(e) => setRound(e.target.value)}>
            <option value="all">All rounds</option>
            {rounds.map((r) => (
              <option key={r} value={r}>
                Round {r}
              </option>
            ))}
          </select>
        </label>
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
        <button type="button" className="btn ghost rp-export" onClick={exportExcel} disabled={!students.length}>
          ⬇ Export to Excel
        </button>
      </div>

      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}

      {fetching && !data ? (
        <p className="live-muted">Loading reports…</p>
      ) : (
        <>
          <div className="progress-stats">
            <div className="progress-stat">
              <span className="progress-stat-value">{pct(totals.rate)}</span>
              <span className="progress-stat-label">Class attendance</span>
            </div>
            <div className="progress-stat">
              <span className="progress-stat-value">{totals.missed}</span>
              <span className="progress-stat-label">Sessions missed</span>
            </div>
            <div className="progress-stat">
              <span className="progress-stat-value">{formatScore(totals.average)}</span>
              <span className="progress-stat-label">Class average (/{SCORE_MAX})</span>
            </div>
            <div className="progress-stat">
              <span className="progress-stat-value">{students.length}</span>
              <span className="progress-stat-label">Students in report</span>
            </div>
          </div>

          <h3 className="rp-section">Attendance</h3>
          <div className="rp-grid rp-grid--2">
            <RankCard
              title="Most absent"
              hint="Sessions whose date has passed without an assessment."
              items={absent}
              empty="No missed sessions 🎉"
              render={(s) => (
                <>
                  <b className="rp-bad">{s.missed} missed</b> · {pct(attendanceRate(s))}
                </>
              )}
            />
            <RankCard
              title="Best attendance"
              items={present}
              empty="No sessions due yet."
              render={(s) => (
                <>
                  <b className="rp-good">{pct(attendanceRate(s))}</b> · {s.attended} attended
                </>
              )}
            />
          </div>

          <h3 className="rp-section">Strengths by category</h3>
          <p className="rp-hint">
            Ranked by <b>score = average × attendance</b>, so regular attendance counts as much as a good
            day. The small figures show the plain average and attendance. Only students with at least{' '}
            {MIN_ASSESSED_FOR_RANKING} assessed sessions are ranked.
          </p>
          <div className="rp-grid rp-grid--3">
            {SCORE_FIELDS.map((f) => {
              const ranking = categoryRanking(students, f)
              const best = ranking.slice(0, 3)
              const support = ranking.length > 3 ? ranking.slice(-2).reverse() : []
              const classAvg = totals.perField[f.key]
              return (
                <div key={f.key} className="rp-card rp-cat">
                  <div className="rp-cat-head">
                    <span className="rp-cat-letter">{f.short}</span>
                    <div>
                      <h3>{f.label}</h3>
                      <small>Class average {formatScore(classAvg)}</small>
                    </div>
                  </div>
                  {best.length === 0 ? (
                    <p className="rp-muted">Not enough scores yet.</p>
                  ) : (
                    <ol className="rp-rank">
                      {best.map((s, i) => (
                        <li key={s.id}>
                          <span className="rp-medal">{MEDALS[i]}</span>
                          <StudentLink s={s} />
                          <RankScore s={s} tone="rp-good" />
                        </li>
                      ))}
                    </ol>
                  )}
                  {support.length > 0 && (
                    <>
                      <span className="rp-support-label">Needs support</span>
                      <ol className="rp-rank">
                        {support.map((s) => (
                          <li key={s.id}>
                            <span className="rp-medal">⚑</span>
                            <StudentLink s={s} />
                            <RankScore s={s} tone="rp-bad" />
                          </li>
                        ))}
                      </ol>
                    </>
                  )}
                </div>
              )
            })}
          </div>

          <h3 className="rp-section">Progress over time</h3>
          <div className="rp-grid rp-grid--2">
            <RankCard
              title="Most improved"
              hint="Average of the last 3 sessions compared with the 3 before."
              items={mv.improving}
              empty="Needs at least 4 assessed sessions per student."
              render={(s) => <Delta value={s.delta} />}
            />
            <RankCard
              title="Slipping"
              hint="Scores dropping recently — worth a conversation."
              items={mv.declining}
              empty="Nobody is slipping 👍"
              render={(s) => <Delta value={s.delta} />}
            />
          </div>

          <h3 className="rp-section">All students</h3>
          <div className="assess-wrap">
            <table className="assess-table rp-table">
              <thead>
                <tr>
                  {COLUMNS.map((c) => (
                    <th key={c.key} title={c.title}>
                      <button type="button" className="rp-sort" onClick={() => toggleSort(c.key)}>
                        {c.label}
                        {sort.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((s) => {
                  const rate = attendanceRate(s)
                  return (
                    <tr key={s.id}>
                      <td>
                        <StudentLink s={s} size={24} />
                      </td>
                      <td>{s.mentor_name || '–'}</td>
                      <td>{s.attended}</td>
                      <td className={s.missed > 0 ? 'rp-bad' : ''}>{s.missed}</td>
                      <td>
                        <span className="rp-rate">
                          <span className="rp-rate-bar" aria-hidden>
                            <span
                              className={rate != null && rate < 0.75 ? 'rp-rate-low' : ''}
                              style={{ width: `${(rate ?? 0) * 100}%` }}
                            />
                          </span>
                          {pct(rate)}
                        </span>
                      </td>
                      {SCORE_FIELDS.map((f) => (
                        <td key={f.key}>{formatScore(num(s[`avg_${f.short.toLowerCase()}`]))}</td>
                      ))}
                      <td>{formatScore(num(s.avg_overall))}</td>
                      <td className="assess-avg">{formatScore(weightedScore(s.avg_overall, s))}</td>
                      <td>
                        <Delta value={scoreDelta(s)} />
                      </td>
                      <td>{s.prompts}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
