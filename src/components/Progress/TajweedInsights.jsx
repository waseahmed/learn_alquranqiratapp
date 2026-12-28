import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { buildTajweedInsights } from '../../services/assessmentIssues'
import { fetchStudentIssues } from '../../services/studentPortal'

export default function TajweedInsights({ student }) {
  const [insights, setInsights] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!student?.id) return undefined
    let cancelled = false
    fetchStudentIssues(student.id, student.mobile).then((issuesResult) => {
      if (cancelled) return
      if (issuesResult.error) {
        setError(issuesResult.error.message || 'Could not load tajweed insights.')
        return
      }
      setInsights(buildTajweedInsights(issuesResult.data))
    })
    return () => {
      cancelled = true
    }
  }, [student?.id, student?.mobile])

  if (!student) return null
  if (error) {
    return (
      <p className="login-error" role="alert">
        {error}
      </p>
    )
  }
  if (!insights) return <p className="live-muted">Loading tajweed insights…</p>
  if (!insights.total) {
    return (
      <section className="tj-insights">
        <h3>Tajweed insights</h3>
        <p className="live-muted">Insights appear after your mentor records corrections.</p>
      </section>
    )
  }

  return (
    <section className="tj-insights">
      <div className="tj-head">
        <h3>Tajweed insights</h3>
        <Link to="/my-corrections">Open corrections</Link>
      </div>
      <div className="tj-stats">
        <span>
          <b>{insights.total}</b>
          recorded
        </span>
        <span>
          <b>{insights.pending}</b>
          pending
        </span>
        <span>
          <b>{insights.practised}</b>
          practised
        </span>
        <span>
          <b>{insights.verified}</b>
          verified
        </span>
        {insights.perAssessed != null && (
          <span>
            <b>{insights.perAssessed}</b>
            per assessed session
          </span>
        )}
      </div>

      <div className="tj-grid">
        <InsightList title="Category-wise mistakes" rows={insights.categories} />
        <InsightList title="Most frequent issues" rows={insights.frequent} />
        <InsightList title="Letters to watch" rows={insights.letters} arabic />
        <InsightList title="Recurring pronunciation" rows={insights.pronunciation} />
        <InsightList title="By week" rows={insights.weeks} />
        <InsightList title="By month" rows={insights.months} />
      </div>

      <div className="tj-focus">
        <h4>Personalized Practice Focus</h4>
        {insights.focus.length === 0 ? (
          <p className="live-muted">No unresolved issues right now. Masha Allah.</p>
        ) : (
          <ul>
            {insights.focus.map((item) => (
              <li key={item.text}>
                {item.text}
                <small>
                  {item.count} unresolved {item.count === 1 ? 'record' : 'records'}
                </small>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function InsightList({ title, rows, arabic }) {
  return (
    <div className="tj-card">
      <h4>{title}</h4>
      {rows.length === 0 ? (
        <p className="live-muted">None recorded.</p>
      ) : (
        <ul>
          {rows.map(([label, count]) => (
            <li key={label}>
              <span dir={arabic ? 'rtl' : undefined} lang={arabic ? 'ar' : undefined}>
                {label}
              </span>
              <b>{count}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
