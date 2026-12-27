import { pageInJuz, juzOfPage } from '../data/mushafPages'

// Indo-Pak 15-line Hafizi layout (mushaf 6, 610 pages). The public quran.com host
// still caps pages at 604, so the CDN host is used for this mushaf.
const API = 'https://api.qurancdn.com/api/qdc'
const MUSHAF = 6
const pageCache = new Map()

export const ISSUE_TYPES = [
  { id: 'madd', label: 'Madd', urdu: 'مد' },
  { id: 'ghunnah', label: 'Ghunnah', urdu: 'غنہ' },
  { id: 'qalqalah', label: 'Qalqalah', urdu: 'قلقلہ' },
  { id: 'ikhfa', label: 'Ikhfa', urdu: 'اخفاء' },
  { id: 'waqf', label: 'Waqf-o-Ibtida', urdu: 'وقف و ابتدا' },
  { id: 'other', label: 'Other tajweed', urdu: 'دیگر' },
]

export function issueLabel(id) {
  return ISSUE_TYPES.find((t) => t.id === id)?.label || id
}

/** Split a word into huruf. Each huruf keeps its harakat, so a click lands on one letter. */
export function splitLetters(text) {
  const raw = String(text || '')
  if (!raw) return []
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const seg = new Intl.Segmenter('ar', { granularity: 'grapheme' })
    return [...seg.segment(raw)].map((s) => s.segment).filter(isHurf)
  }
  return [...raw].filter(isHurf)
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

async function fetchPageVerses(page) {
  const verses = []
  let next = 1
  while (next) {
    const url =
      `${API}/verses/by_page/${page}?mushaf=${MUSHAF}&words=true` +
      `&word_fields=text_indopak,char_type_name,line_number` +
      `&fields=juz_number,page_number&per_page=50&page=${next}`
    const res = await fetch(url)
    if (!res.ok) throw new Error('Could not load this mushaf page. Check the internet connection.')
    const json = await res.json()
    verses.push(...(json.verses || []))
    next = json.pagination?.next_page || null
  }
  return verses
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
      const text = word.text_indopak || word.text || ''
      lines.get(lineNo).push({
        surah,
        ayah,
        wordPos: word.position,
        text,
        isEnd,
        letters: isEnd ? [] : splitLetters(text),
      })
    }
  }

  const pageData = {
    page,
    juz: juzOfPage(page),
    pageInJuz: pageInJuz(page),
    surahs,
    lines: [...lines.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([line, words]) => ({ line, words })),
  }
  pageCache.set(page, pageData)
  return pageData
}
