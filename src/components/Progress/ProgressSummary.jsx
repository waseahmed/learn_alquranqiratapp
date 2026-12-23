import { SCORE_FIELDS, SCORE_MAX, formatScore } from '../../services/assessment'

export default function ProgressSummary({ summary }) {
  const pct = summary.total ? Math.round((summary.scored / summary.total) * 100) : 0
  return (
    <div className="progress-summary">
      <div className="progress-stats">
        <div className="progress-stat">
          <span className="progress-stat-value">
            {summary.scored}/{summary.total}
          </span>
          <span className="progress-stat-label">Sessions assessed</span>
          <span className="progress-bar" aria-hidden>
            <span style={{ width: `${pct}%` }} />
          </span>
        </div>
        <div className="progress-stat">
          <span className="progress-stat-value">{formatScore(summary.overall)}</span>
          <span className="progress-stat-label">Average score (out of {SCORE_MAX})</span>
        </div>
        <div className="progress-stat">
          <span className="progress-stat-value">{summary.rakahs}</span>
          <span className="progress-stat-label">Rak&apos;ahs in plan</span>
        </div>
        <div className="progress-stat">
          <span className="progress-stat-value">{summary.prompts}</span>
          <span className="progress-stat-label">Prompts recorded</span>
        </div>
      </div>

      <div className="progress-fields">
        {SCORE_FIELDS.map((f) => {
          const v = summary.perField[f.key]
          return (
            <div key={f.key} className="progress-field">
              <span className="progress-field-label">
                <strong>{f.short}</strong> {f.label}
              </span>
              <span className="progress-bar progress-bar--field" aria-hidden>
                <span style={{ width: `${v == null ? 0 : (v / SCORE_MAX) * 100}%` }} />
              </span>
              <span className="progress-field-value">{formatScore(v)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
