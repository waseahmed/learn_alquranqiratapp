import { juzPageRange } from '../data/mushafPages.js'

function paraNumbers(text) {
  const value = String(text || '')
  const bracketed = [...value.matchAll(/\((\d{1,2})\)/g)].map((m) => Number(m[1]))
  const found = bracketed.length ? bracketed : [...value.matchAll(/\d{1,2}/g)].map((m) => Number(m[0]))
  return found.filter((n) => n >= 1 && n <= 30)
}

// Turns a plan session such as "Wal Muhsanaat (5)" with Saffa "1–8" into the
// mushaf pages it covers. Two paras ("(28) / (29)") pair with two ranges ("16–20 / 1–5").
export function assignmentPages(session) {
  const paras = paraNumbers(session?.assigned_para)
  if (!paras.length) return []
  const ranges = String(session?.safha_range || '')
    .split('/')
    .map((part) => part.match(/(\d+)(?:\s*[-–—]\s*(\d+))?/))
    .filter(Boolean)

  const pages = []
  const seen = new Set()
  const parts = ranges.length ? ranges : [null]
  parts.forEach((part, i) => {
    const para = paras[Math.min(i, paras.length - 1)]
    const { count } = juzPageRange(para)
    const from = part ? Number(part[1]) : 1
    const to = part?.[2] ? Number(part[2]) : from
    for (let page = Math.min(from, to); page <= Math.max(from, to); page += 1) {
      const key = `${para}:${page}`
      if (page < 1 || page > count || seen.has(key)) continue
      seen.add(key)
      pages.push({ para, page })
    }
  })
  return pages
}
