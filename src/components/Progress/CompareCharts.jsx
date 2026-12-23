import { SCORE_FIELDS, SCORE_MAX } from '../../services/assessment'

export const COMPARE_COLORS = ['#1e6039', '#c99334', '#2f6fb0', '#a8493e']

/** Overlaid radar of the six score categories (0–10 scale). */
export function RadarCompare({ items }) {
  const size = 320
  const c = size / 2
  const radius = 112
  const n = SCORE_FIELDS.length
  const angle = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n
  const point = (i, value) => {
    const r = (Math.max(0, value) / SCORE_MAX) * radius
    return [c + r * Math.cos(angle(i)), c + r * Math.sin(angle(i))]
  }

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="cmp-radar" role="img" aria-label="Category comparison radar">
      {[0.25, 0.5, 0.75, 1].map((g) => (
        <polygon
          key={g}
          className="cmp-grid"
          points={SCORE_FIELDS.map((_, i) => point(i, g * SCORE_MAX).join(',')).join(' ')}
        />
      ))}
      {SCORE_FIELDS.map((f, i) => {
        const [x, y] = point(i, SCORE_MAX)
        const [lx, ly] = point(i, SCORE_MAX + 1.6)
        return (
          <g key={f.key}>
            <line x1={c} y1={c} x2={x} y2={y} className="cmp-grid" />
            <text x={lx} y={ly} className="cmp-axis" textAnchor="middle" dominantBaseline="middle">
              {f.label}
            </text>
          </g>
        )
      })}
      {items.map((it) => {
        const pts = SCORE_FIELDS.map((f, i) => point(i, Number(it.student[`avg_${f.short.toLowerCase()}`]) || 0))
        return (
          <g key={it.student.id}>
            <polygon
              points={pts.map((p) => p.join(',')).join(' ')}
              fill={it.color}
              fillOpacity="0.14"
              stroke={it.color}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {pts.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="3.4" fill={it.color} />
            ))}
          </g>
        )
      })}
    </svg>
  )
}

/** Session-by-session average, one line per student, x = nth assessed session. */
export function TrendCompare({ items }) {
  const series = items.filter((it) => it.timeline && it.timeline.length > 0)
  const longest = Math.max(0, ...series.map((it) => it.timeline.length))
  if (!series.length || longest < 2) {
    return <p className="live-muted">Session trends appear once students have at least two assessed sessions.</p>
  }
  const w = 640
  const h = 200
  const padL = 28
  const padR = 14
  const padY = 16
  const step = (w - padL - padR) / (longest - 1)
  const x = (i) => padL + i * step
  const y = (v) => h - padY - (v / SCORE_MAX) * (h - padY * 2)

  return (
    <div className="trend">
      <svg viewBox={`0 0 ${w} ${h}`} className="cmp-trend-svg" role="img" aria-label="Session score trend comparison">
        {[0, 2.5, 5, 7.5, 10].map((g) => (
          <g key={g}>
            <line x1={padL} x2={w - padR} y1={y(g)} y2={y(g)} className="trend-grid" />
            <text x={padL - 6} y={y(g)} className="cmp-axis-num" textAnchor="end" dominantBaseline="middle">
              {g}
            </text>
          </g>
        ))}
        {series.map((it) => (
          <g key={it.student.id}>
            <polyline
              points={it.timeline.map((s, i) => `${x(i)},${y(s.avg)}`).join(' ')}
              fill="none"
              stroke={it.color}
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {it.timeline.map((s, i) => (
              <circle key={s.id} cx={x(i)} cy={y(s.avg)} r="3.6" fill={it.color}>
                <title>
                  {it.student.full_name} · session {i + 1} · {Number(s.avg).toFixed(1)}
                </title>
              </circle>
            ))}
          </g>
        ))}
      </svg>
      <div className="trend-axis">
        <span>1st assessed session</span>
        <span>Latest ({longest})</span>
      </div>
    </div>
  )
}
