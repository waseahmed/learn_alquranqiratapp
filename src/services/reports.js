import { SCORE_FIELDS } from './assessment'

export const MIN_ASSESSED_FOR_RANKING = 2

export function attendanceRate(s) {
  const due = (s.attended || 0) + (s.missed || 0)
  return due ? s.attended / due : null
}

export function scoreDelta(s) {
  if (s.recent_avg == null || s.prev_avg == null) return null
  return Number(s.recent_avg) - Number(s.prev_avg)
}

export function classTotals(students) {
  const attended = students.reduce((n, s) => n + (s.attended || 0), 0)
  const missed = students.reduce((n, s) => n + (s.missed || 0), 0)
  const scored = students.filter((s) => s.avg_overall != null)
  const perField = {}
  for (const f of SCORE_FIELDS) {
    const key = `avg_${f.short.toLowerCase()}`
    const vals = students.map((s) => s[key]).filter((v) => v != null).map(Number)
    perField[f.key] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
  }
  return {
    attended,
    missed,
    rate: attended + missed ? attended / (attended + missed) : null,
    average: scored.length
      ? scored.reduce((n, s) => n + Number(s.avg_overall), 0) / scored.length
      : null,
    perField,
  }
}

export function mostAbsent(students, count = 5) {
  return students
    .filter((s) => s.missed > 0)
    .sort((a, b) => b.missed - a.missed || (attendanceRate(a) ?? 1) - (attendanceRate(b) ?? 1))
    .slice(0, count)
}

export function bestAttendance(students, count = 5) {
  return students
    .filter((s) => attendanceRate(s) != null)
    .sort((a, b) => attendanceRate(b) - attendanceRate(a) || b.attended - a.attended)
    .slice(0, count)
}

/** Average scaled by attendance rate, so missed sessions pull the score down. */
export function weightedScore(avg, s) {
  const rate = attendanceRate(s)
  if (avg == null || rate == null) return null
  return Number(avg) * rate
}

function rankBy(students, key) {
  return students
    .filter((s) => s[key] != null && s.attended >= MIN_ASSESSED_FOR_RANKING)
    .map((s) => ({ ...s, average: Number(s[key]), value: weightedScore(s[key], s) }))
    .sort((a, b) => b.value - a.value || b.attended - a.attended)
}

export function categoryRanking(students, field) {
  return rankBy(students, `avg_${field.short.toLowerCase()}`)
}

export function overallRanking(students) {
  return rankBy(students, 'avg_overall')
}

export function movers(students, count = 3) {
  const withDelta = students
    .map((s) => ({ ...s, delta: scoreDelta(s) }))
    .filter((s) => s.delta != null)
  return {
    improving: withDelta.filter((s) => s.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, count),
    declining: withDelta.filter((s) => s.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, count),
  }
}
