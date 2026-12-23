import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import Header from '../../components/Layout/Header'
import AdminNav from '../../components/Progress/AdminNav'
import { StudentChip } from '../../components/Progress/AssessmentTable'
import { COMPARE_COLORS, RadarCompare, TrendCompare } from '../../components/Progress/CompareCharts'
import { SCORE_FIELDS, formatScore, scoredTimeline, todayIso } from '../../services/assessment'
import { attendanceRate, overallRanking, scoreDelta, weightedScore } from '../../services/reports'
import { adminStudentSheet, adminStudentStats } from '../../services/studentPortal'

const MAX_COMPARE = 4

function pct(v) {
  return v == null ? '–' : `${Math.round(v * 100)}%`
}

function num(v) {
  return v == null ? null : Number(v)
}

function trendText(v) {
  if (v == null) return '–'
  if (Math.abs(v) < 0.2) return '→ steady'
  return v > 0 ? `▲ ${v.toFixed(1)}` : `▼ ${Math.abs(v).toFixed(1)}`
}

// higher: true = bigger is better. wins = counted in the "leads in" summary.
function buildMetrics() {
  return [
    { id: 'rate', group: 'Attendance', label: 'Attendance', higher: true, wins: true, get: (s) => attendanceRate(s), show: pct },
    { id: 'attended', group: 'Attendance', label: 'Sessions attended', higher: true, get: (s) => s.attended, show: String },
    { id: 'missed', group: 'Attendance', label: 'Sessions missed', higher: false, get: (s) => s.missed, show: String },
    ...SCORE_FIELDS.map((f) => ({
      id: f.key,
      group: 'Scores',
      label: `${f.label} (${f.short})`,
      higher: true,
      wins: true,
      get: (s) => num(s[`avg_${f.short.toLowerCase()}`]),
      show: formatScore,
    })),
    { id: 'avg', group: 'Overall', label: 'Average', higher: true, wins: true, get: (s) => num(s.avg_overall), show: formatScore },
    {
      id: 'score',
      group: 'Overall',
      label: 'Score (average × attendance)',
      higher: true,
      wins: true,
      get: (s) => weightedScore(s.avg_overall, s),
      show: formatScore,
    },
    { id: 'trend', group: 'Overall', label: 'Recent trend', higher: true, get: (s) => scoreDelta(s), show: trendText },
    { id: 'prompts', group: 'Overall', label: 'Prompts given', higher: false, get: (s) => s.prompts, show: String },
  ]
}

const METRICS = buildMetrics()

function bestIds(metric, items) {
  const vals = items.map((it) => ({ id: it.student.id, v: metric.get(it.student) })).filter((x) => x.v != null)
  if (vals.length < 2) return new Set()
  const target = metric.higher ? Math.max(...vals.map((x) => x.v)) : Math.min(...vals.map((x) => x.v))
  const winners = vals.filter((x) => Math.abs(x.v - target) < 1e-9)
  if (winners.length === vals.length) return new Set() // everyone equal
  return new Set(winners.map((x) => x.id))
}

export default function AdminComparePage() {
  const { menuCollapsed, adminStats } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const [round, setRound] = useState('all')
  const [data, setData] = useState(null)
  const [fetching, setFetching] = useState(true)
  const [error, setError] = useState('')
  const [timelines, setTimelines] = useState({})

  const ids = useMemo(
    () => (params.get('ids') || '').split(',').filter(Boolean).slice(0, MAX_COMPARE),
    [params],
  )

  useEffect(() => {
    let cancelled = false
    setFetching(true)
    adminStudentStats(round === 'all' ? null : Number(round), todayIso()).then(({ data: d, error: e }) => {
      if (cancelled) return
      setFetching(false)
      if (e) setError(e.message || 'Could not load students.')
      else {
        setError('')
        setData(d)
      }
    })
    return () => {
      cancelled = true
    }
  }, [round])

  const students = data?.students || []
  const rounds = data?.rounds || adminStats?.rounds || []
  const ranked = useMemo(() => overallRanking(students), [students])

  const items = useMemo(
    () =>
      ids
        .map((id, i) => ({ student: students.find((s) => s.id === id), color: COMPARE_COLORS[i % COMPARE_COLORS.length] }))
        .filter((it) => it.student)
        .map((it) => ({ ...it, timeline: timelines[`${round}:${it.student.id}`] })),
    [ids, students, timelines, round],
  )

  // Load each selected student's session history for the trend chart.
  useEffect(() => {
    let cancelled = false
    ids.forEach((id) => {
      const key = `${round}:${id}`
      if (timelines[key]) return
      adminStudentSheet(id).then(({ data: d }) => {
        if (cancelled) return
        const sessions = (d?.sessions || []).filter((s) => round === 'all' || s.round_no === Number(round))
        setTimelines((prev) => ({ ...prev, [key]: scoredTimeline(sessions) }))
      })
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, round])

  function setIds(next) {
    if (next.length) setParams({ ids: next.join(',') }, { replace: true })
    else setParams({}, { replace: true })
  }

  function addStudent(id) {
    if (id && !ids.includes(id) && ids.length < MAX_COMPARE) setIds([...ids, id])
  }

  function removeStudent(id) {
    setIds(ids.filter((x) => x !== id))
  }

  const available = students.filter((s) => !ids.includes(s.id))

  const wins = useMemo(() => {
    const tally = {}
    items.forEach((it) => (tally[it.student.id] = 0))
    if (items.length < 2) return { tally, total: 0 }
    let total = 0
    METRICS.filter((m) => m.wins).forEach((m) => {
      const best = bestIds(m, items)
      if (best.size) {
        total += 1
        best.forEach((id) => (tally[id] += 1))
      }
    })
    return { tally, total }
  }, [items])

  const groups = [...new Set(METRICS.map((m) => m.group))]

  return (
    <section className="guide admin-compare">
      <Header
        title="Compare students"
        subtitle="Put up to 4 students side by side"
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
          Add student
          <select
            value=""
            onChange={(e) => addStudent(e.target.value)}
            disabled={ids.length >= MAX_COMPARE || !available.length}
          >
            <option value="">
              {ids.length >= MAX_COMPARE ? `Maximum ${MAX_COMPARE} students` : 'Select a student…'}
            </option>
            {available.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </select>
        </label>
        {ids.length > 0 && (
          <button type="button" className="btn ghost rp-export" onClick={() => setIds([])}>
            Clear
          </button>
        )}
      </div>

      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}

      {fetching && !data ? (
        <p className="live-muted">Loading students…</p>
      ) : items.length === 0 ? (
        <div className="cmp-empty">
          <strong>Choose two or more students to compare.</strong>
          <p>
            Pick them from <em>Add student</em> above. You will see attendance, every score category, the overall
            score and the session trend side by side.
          </p>
        </div>
      ) : (
        <>
          <div className="cmp-cards">
            {items.map((it) => {
              const s = it.student
              const rank = ranked.findIndex((r) => r.id === s.id)
              return (
                <div key={s.id} className="cmp-card" style={{ '--cmp': it.color }}>
                  <button type="button" className="cmp-remove" onClick={() => removeStudent(s.id)} aria-label={`Remove ${s.full_name}`}>
                    ✕
                  </button>
                  <Link to={`/admin/progress/${s.id}`} className="rp-student">
                    <StudentChip name={s.full_name} photoPath={s.photo_path} size={34} />
                  </Link>
                  <small>{s.mentor_name ? `Mentor: ${s.mentor_name}` : 'No mentor set'}</small>
                  <div className="cmp-card-score">
                    <b>{formatScore(weightedScore(s.avg_overall, s))}</b>
                    <span>score</span>
                  </div>
                  <small>
                    {rank >= 0 ? `#${rank + 1} of ${ranked.length} in class` : 'Not ranked yet (needs 2+ assessed sessions)'}
                  </small>
                  {items.length > 1 && wins.total > 0 && (
                    <span className="cmp-wins">
                      Leads in {wins.tally[s.id]} of {wins.total}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          {items.length === 1 && <p className="rp-hint">Add at least one more student to see the comparison highlights.</p>}

          <div className="rp-grid rp-grid--2 cmp-charts">
            <div className="rp-card">
              <h3>Strengths by category</h3>
              <RadarCompare items={items} />
              <ul className="cmp-legend">
                {items.map((it) => (
                  <li key={it.student.id}>
                    <span className="cmp-swatch" style={{ background: it.color }} />
                    {it.student.full_name}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rp-card">
              <h3>Session-by-session average</h3>
              <p className="rp-hint">Each point is one assessed session (average of the six categories).</p>
              <TrendCompare items={items} />
              <ul className="cmp-legend">
                {items.map((it) => (
                  <li key={it.student.id}>
                    <span className="cmp-swatch" style={{ background: it.color }} />
                    {it.student.full_name}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <h3 className="rp-section">Side by side</h3>
          <div className="assess-wrap">
            <table className="assess-table cmp-table">
              <thead>
                <tr>
                  <th>Measure</th>
                  {items.map((it) => (
                    <th key={it.student.id}>
                      <span className="cmp-swatch" style={{ background: it.color }} /> {it.student.full_name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <Fragment key={g}>
                    <tr className="cmp-group">
                      <td colSpan={items.length + 1}>{g}</td>
                    </tr>
                    {METRICS.filter((m) => m.group === g).map((m) => {
                      const best = bestIds(m, items)
                      return (
                        <tr key={m.id}>
                          <td>{m.label}</td>
                          {items.map((it) => {
                            const v = m.get(it.student)
                            return (
                              <td key={it.student.id} className={best.has(it.student.id) ? 'cmp-best' : ''}>
                                {v == null ? '–' : m.show(v)}
                                {best.has(it.student.id) ? ' ★' : ''}
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rp-hint">★ marks the best value in each row (fewest for missed sessions and prompts).</p>
        </>
      )}
    </section>
  )
}
