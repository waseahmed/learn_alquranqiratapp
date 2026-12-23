export const SCORE_FIELDS = [
  { key: 'score_h', short: 'H', label: 'Hifz' },
  { key: 'score_t', short: 'T', label: 'Tajweed' },
  { key: 'score_r', short: 'R', label: 'Rawani' },
  { key: 'score_s', short: 'S', label: 'Husn-e-Saut' },
  { key: 'score_w', short: 'W', label: 'Waqf/Ibtida' },
  { key: 'score_c', short: 'C', label: 'Confidence' },
]

export const SCORE_MIN = 1
export const SCORE_MAX = 10

// "1–8" = 8, "16–20 / 1–5" = 5 + 5 = 10.
export function rakahCount(range) {
  const text = String(range || '')
  const matches = [...text.matchAll(/(\d+)\s*[-–—]\s*(\d+)/g)]
  if (matches.length) {
    return matches.reduce((n, m) => n + Math.max(0, Number(m[2]) - Number(m[1]) + 1), 0)
  }
  return /^\s*\d+\s*$/.test(text) ? 1 : 0
}

export function sessionAverage(session) {
  const vals = SCORE_FIELDS.map((f) => session[f.key]).filter((v) => v != null && v !== '')
  if (!vals.length) return null
  return vals.reduce((a, b) => a + Number(b), 0) / vals.length
}

export function summarizeSessions(sessions) {
  const scored = sessions.filter((s) => s.scored_at)
  const perField = {}
  for (const f of SCORE_FIELDS) {
    const vals = scored.map((s) => s[f.key]).filter((v) => v != null)
    perField[f.key] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
  }
  const avgs = scored.map(sessionAverage).filter((v) => v != null)
  return {
    total: sessions.length,
    scored: scored.length,
    rakahs: sessions.reduce((n, s) => n + rakahCount(s.rakah_range), 0),
    prompts: scored.reduce((n, s) => n + (s.prompts || 0), 0),
    overall: avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null,
    perField,
  }
}

export function formatScore(value) {
  if (value == null || value === '') return '–'
  const n = Number(value)
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

export function formatShortDate(iso) {
  if (!iso) return ''
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return String(iso)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

export function todayIso() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function shiftIso(iso, days) {
  const [y, m, d] = iso.split('-').map(Number)
  const next = new Date(y, m - 1, d + days)
  const pad = (n) => String(n).padStart(2, '0')
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`
}

function byDateThenSession(a, b) {
  return (
    String(a.practice_date || '9999').localeCompare(String(b.practice_date || '9999')) ||
    (a.round_no || 0) - (b.round_no || 0) ||
    (a.session_no || 0) - (b.session_no || 0)
  )
}

export const ATTENDANCE_STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'late', label: 'Late' },
  { value: 'absent', label: 'Absent' },
  { value: 'excused', label: 'Excused' },
]

// 'attended' | 'missed' | 'excused' | 'upcoming'
// An explicit status wins; otherwise a scored session counts as attended and a
// past unscored session as missed.
export function sessionAttendance(s, today = todayIso()) {
  if (s.attendance === 'present' || s.attendance === 'late') return 'attended'
  if (s.attendance === 'absent') return 'missed'
  if (s.attendance === 'excused') return 'excused'
  if (s.scored_at) return 'attended'
  if (s.practice_date && s.practice_date < today) return 'missed'
  return 'upcoming'
}

export function attendanceStats(sessions, today = todayIso()) {
  let attended = 0
  let missed = 0
  let excused = 0
  let upcoming = 0
  for (const s of sessions) {
    const a = sessionAttendance(s, today)
    if (a === 'attended') attended += 1
    else if (a === 'missed') missed += 1
    else if (a === 'excused') excused += 1
    else upcoming += 1
  }
  const due = attended + missed
  return { attended, missed, excused, upcoming, due, rate: due ? attended / due : null }
}

export function focusAreas(perField, count = 2) {
  return SCORE_FIELDS.map((f) => ({ ...f, value: perField[f.key] }))
    .filter((f) => f.value != null)
    .sort((a, b) => a.value - b.value)
    .slice(0, count)
}

export function strongestArea(perField) {
  const list = SCORE_FIELDS.map((f) => ({ ...f, value: perField[f.key] })).filter((f) => f.value != null)
  if (!list.length) return null
  return list.sort((a, b) => b.value - a.value)[0]
}

export function scoredTimeline(sessions) {
  return sessions
    .filter((s) => s.scored_at)
    .sort(byDateThenSession)
    .map((s) => ({ ...s, avg: sessionAverage(s) }))
    .filter((s) => s.avg != null)
}

// Compares the last 3 assessed sessions with the 3 before them.
export function scoreTrend(sessions) {
  const t = scoredTimeline(sessions)
  if (t.length < 4) return null
  const recent = t.slice(-3)
  const before = t.slice(-6, -3)
  const avg = (arr) => arr.reduce((n, s) => n + s.avg, 0) / arr.length
  return avg(recent) - avg(before)
}

export function weakestSessions(sessions, count = 3) {
  return scoredTimeline(sessions)
    .sort((a, b) => a.avg - b.avg)
    .slice(0, count)
}

export function nextSession(sessions, today = todayIso()) {
  return (
    sessions
      .filter((s) => !s.scored_at && s.practice_date && s.practice_date >= today)
      .sort(byDateThenSession)[0] || null
  )
}

// Consecutive assessed sessions, counting back from the most recent due session.
export function attendanceStreak(sessions, today = todayIso()) {
  const due = sessions
    .filter((s) => {
      const a = sessionAttendance(s, today)
      return a === 'attended' || a === 'missed'
    })
    .sort(byDateThenSession)
  let streak = 0
  for (let i = due.length - 1; i >= 0; i -= 1) {
    if (sessionAttendance(due[i], today) !== 'attended') break
    streak += 1
  }
  return streak
}

export function groupByRound(sessions) {
  const map = new Map()
  for (const s of sessions) {
    const key = s.round_no || 1
    if (!map.has(key)) map.set(key, { roundNo: key, title: s.round_title || '', sessions: [] })
    const g = map.get(key)
    if (!g.title && s.round_title) g.title = s.round_title
    g.sessions.push(s)
  }
  return [...map.values()].sort((a, b) => a.roundNo - b.roundNo)
}
