import { SCORE_MAX, formatScore, formatShortDate } from '../../services/assessment'

export default function ScoreTrend({ timeline }) {
  if (timeline.length < 2) {
    return <p className="live-muted">The trend appears after two assessed sessions.</p>
  }
  const w = 600
  const h = 160
  const padX = 16
  const padY = 16
  const step = (w - padX * 2) / (timeline.length - 1)
  const y = (v) => h - padY - (v / SCORE_MAX) * (h - padY * 2)
  const points = timeline.map((s, i) => [padX + i * step, y(s.avg)])
  const line = points.map(([px, py]) => `${px},${py}`).join(' ')
  const area = `${padX},${h - padY} ${line} ${padX + (timeline.length - 1) * step},${h - padY}`

  return (
    <div className="trend">
      <svg viewBox={`0 0 ${w} ${h}`} className="trend-svg" preserveAspectRatio="none" role="img" aria-label="Score trend">
        {[2.5, 5, 7.5].map((g) => (
          <line key={g} x1={padX} x2={w - padX} y1={y(g)} y2={y(g)} className="trend-grid" />
        ))}
        <polygon points={area} className="trend-area" />
        <polyline points={line} className="trend-line" />
        {points.map(([px, py], i) => (
          <circle key={timeline[i].id} cx={px} cy={py} r="4.5" className="trend-dot">
            <title>
              {formatShortDate(timeline[i].practice_date)} · {timeline[i].assigned_para || ''} ·{' '}
              {formatScore(timeline[i].avg)}
            </title>
          </circle>
        ))}
      </svg>
      <div className="trend-axis">
        <span>{formatShortDate(timeline[0].practice_date)}</span>
        <span>{formatShortDate(timeline[timeline.length - 1].practice_date)}</span>
      </div>
    </div>
  )
}
