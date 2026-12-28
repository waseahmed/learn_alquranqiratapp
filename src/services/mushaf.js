import { pageInJuz, juzOfPage } from '../data/mushafPages.js'
import { TAJWEED_CATEGORIES, categoryLabel } from '../data/assessmentCatalog.js'
import { categoryCounts as countCategories } from './assessmentIssues.js'

// Indo-Pak 15-line Hafizi layout (mushaf 6, 610 pages). The public quran.com host
// still caps pages at 604, so the CDN host is used for this mushaf.
const API = 'https://api.qurancdn.com/api/qdc'
const MUSHAF = 6
const pageCache = new Map()

export const ISSUE_TYPES = TAJWEED_CATEGORIES.map(({ id, label, urdu }) => ({ id, label, urdu }))

export function issueLabel(id) {
  return categoryLabel(id)
}

/** Class date for a correction. Older rows fall back to the day they were saved. */
export function issueDate(issue) {
  return String(issue?.session_date || issue?.created_at || '').slice(0, 10)
}

export function groupIssuesByDate(issues) {
  const map = new Map()
  for (const issue of issues || []) {
    const day = issueDate(issue) || 'undated'
    if (!map.has(day)) map.set(day, [])
    map.get(day).push(issue)
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
}

/** One huruf can carry more than one tajweed category. */
export function categoryCounts(issues) {
  return countCategories(issues)
}

/** Huruf with their offsets in the original word, so a click on joined text can find the letter. */
export function letterRanges(text) {
  const raw = String(text || '')
  if (!raw) return []
  const parts =
    typeof Intl !== 'undefined' && Intl.Segmenter
      ? [...new Intl.Segmenter('ar', { granularity: 'grapheme' }).segment(raw)].map((s) => ({
          letter: s.segment,
          start: s.index,
          end: s.index + s.segment.length,
        }))
      : [...raw].map((letter, start) => ({ letter, start, end: start + letter.length }))
  return parts.filter((p) => isHurf(p.letter))
}

/** Split a word into huruf. Each huruf keeps its harakat, so a click lands on one letter. */
export function splitLetters(text) {
  return letterRanges(text).map((p) => p.letter)
}

export function letterIndexAt(ranges, offset) {
  if (!ranges.length) return 0
  const hit = ranges.findIndex((r) => offset >= r.start && offset < r.end)
  if (hit >= 0) return hit
  const next = ranges.findIndex((r) => r.start >= offset)
  return next >= 0 ? next : ranges.length - 1
}

/** Drop invisible marks. Keep Indo-Pak waqf signs, which use private-use codes. */
export function cleanIndopak(text) {
  return String(text || '').replace(/[\u200B-\u200F\uFEFF]/g, '')
}

const MADD_MARKS = new Set(['\u0653', '\u06E4'])

function maddMarks(text) {
  return [...String(text || '')].filter((ch) => MADD_MARKS.has(ch))
}

/**
 * text_indopak writes some madd signs as U+0653. This Indo-Pak font draws that
 * mark as a short stroke beside the letter. The matching font text uses U+06E4
 * for those same madds, which draws the curved madd used in the printed mushaf.
 * Maddah before hamza stays U+0653 in both texts, so those words are left alone.
 */
export function alignMaddMarks(text, fontText) {
  const source = String(text || '')
  const wanted = maddMarks(fontText)
  const current = maddMarks(source)
  if (!wanted.length || wanted.length !== current.length) return source
  let i = 0
  return [...source].map((ch) => (MADD_MARKS.has(ch) ? wanted[i++] : ch)).join('')
}

function isHurf(g) {
  if (!g || !g.trim() || g === '\u0640') return false
  // Drop zero-width and private-use marks that Indo-Pak text sometimes carries.
  return ![...g].some((ch) => {
    const c = ch.codePointAt(0)
    return c === 0x200b || c === 0x200c || c === 0x200d || c === 0xfeff || (c >= 0xe000 && c <= 0xf8ff)
  })
}

export function issueKey(issue) {
  return `${issue.surah_no}:${issue.ayah_no}:${issue.word_pos}:${issue.letter_index}`
}

export function hurufKey(surah, ayah, wordPos, letterIndex) {
  return `${surah}:${ayah}:${wordPos}:${letterIndex}`
}

export { baseLetter } from './assessmentIssues.js'

async function fetchPageVerses(page) {
  const verses = []
  let next = 1
  while (next) {
    const url =
      `${API}/verses/by_page/${page}?mushaf=${MUSHAF}&words=true` +
      `&word_fields=text_indopak,text_indopak_nastaleeq,char_type_name,line_number` +
      `&fields=juz_number,page_number&per_page=50&page=${next}`
    const res = await fetch(url)
    if (!res.ok) throw new Error('Could not load this mushaf page. Check the internet connection.')
    const json = await res.json()
    verses.push(...(json.verses || []))
    next = json.pagination?.next_page || null
  }
  return verses
}

export const BISMILLAH = 'بِسۡمِ اللهِ الر\u0651\u064Eحۡمٰنِ الر\u0651\u064Eحِيۡمِ'

/**
 * The layout leaves room before each surah for its title and the Bismillah.
 * Fill those rows, keeping the Quran words themselves unchanged.
 */
export function withSurahOpenings(lines) {
  const out = []
  for (const line of lines) {
    const first = line.words[0]
    if (first && first.ayah === 1 && first.wordPos === 1) {
      out.push({ line: `${line.line}-title`, kind: 'title', surah: first.surah, words: [] })
      if (first.surah !== 1 && first.surah !== 9) {
        out.push({ line: `${line.line}-bismillah`, kind: 'bismillah', surah: first.surah, words: [] })
      }
    }
    const fatiha = first?.surah === 1 && first.ayah === 1
    out.push(fatiha ? { ...line, kind: 'bismillah' } : line)
  }
  return out
}

/** Verses on one 15-line Indo-Pak Hafizi page, with words split into lines. */
export async function fetchMushafPage(page) {
  if (pageCache.has(page)) return pageCache.get(page)

  const verses = await fetchPageVerses(page)
  const lines = new Map()
  const surahs = []
  for (const verse of verses) {
    const [surah, ayah] = String(verse.verse_key || '').split(':').map(Number)
    if (surah && !surahs.includes(surah)) surahs.push(surah)
    for (const word of verse.words || []) {
      const lineNo = word.line_number || 1
      if (!lines.has(lineNo)) lines.set(lineNo, [])
      const isEnd = word.char_type_name === 'end'
      const text = cleanIndopak(
        alignMaddMarks(word.text_indopak || word.text || '', word.text_indopak_nastaleeq),
      )
      lines.get(lineNo).push({
        surah,
        ayah,
        wordPos: word.position,
        text,
        isEnd,
        letters: isEnd ? [] : splitLetters(text),
        ranges: isEnd ? [] : letterRanges(text),
      })
    }
  }

  const pageData = {
    page,
    juz: juzOfPage(page),
    pageInJuz: pageInJuz(page),
    surahs,
    lines: withSurahOpenings(
      [...lines.entries()].sort((a, b) => a[0] - b[0]).map(([line, words]) => ({ line, words })),
    ),
  }
  pageCache.set(page, pageData)
  return pageData
}
