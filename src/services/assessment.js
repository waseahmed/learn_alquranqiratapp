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
