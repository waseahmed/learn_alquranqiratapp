import {
  PRONUNCIATION_HINTS,
  allCategories,
  categoryLabel,
  findSubcategory,
  issueEntryLabel,
} from '../data/assessmentCatalog.js'

const LETTER = /\p{L}/u

/** Base Arabic letter of a grapheme. Harakaat stay on the original text. */
export function baseLetter(grapheme) {
  const chars = [...String(grapheme || '')]
  return chars.find((ch) => LETTER.test(ch)) || String(grapheme || '')
}

export function issueStatus(issue) {
  const status = issue?.status
  if (status === 'verified') return 'verified'
  if (status === 'practised' || status === 'corrected') return 'practised'
  return 'pending'
}

export function statusLabel(issue) {
  const status = issueStatus(issue)
  if (status === 'verified') return 'Verified'
  if (status === 'practised') return 'Practised'
  return 'Pending'
}

/** New detailed issues, or the older category list on records saved before v31. */
export function issueEntries(issue) {
  if (Array.isArray(issue?.issues) && issue.issues.length) {
    return issue.issues.map((entry) => ({
      type: entry.type || issue.assessment_type || 'tajweed',
      category: entry.category,
      subcategory: entry.subcategory || null,
      label: issueEntryLabel(entry),
    }))
  }
  return (issue?.issue_types || []).map((category) => ({
    type: issue?.assessment_type || 'tajweed',
    category,
    subcategory: null,
    label: categoryLabel(category),
  }))
}

export function issueSummary(issue) {
  const labels = issueEntries(issue).map((entry) => entry.label)
  return labels.join(', ') || 'Note'
}

export function hintsForLetter(letter) {
  const base = baseLetter(letter)
  const matched = PRONUNCIATION_HINTS.filter((hint) => hint.letters.includes(base))
  const rest = PRONUNCIATION_HINTS.filter((hint) => !hint.letters.includes(base))
  return [...matched, ...rest]
}

/** Pronunciation hints for the letters of a whole word, falling back to the common ones. */
export function hintsForWord(letters) {
  const bases = new Set((letters || []).map(baseLetter))
  const matched = PRONUNCIATION_HINTS.filter((hint) => hint.letters.some((letter) => bases.has(letter)))
  const rest = PRONUNCIATION_HINTS.filter((hint) => !matched.includes(hint))
  return [...matched, ...rest]
}

/** What a correction card shows: the whole word for word corrections, otherwise the Harf. */
export function issueTarget(issue) {
  return issue?.scope === 'word' && issue.word_text ? issue.word_text : issue?.letter_text || ''
}

export function suggestedNotes(entries) {
  const notes = []
  for (const entry of entries || []) {
    const sub = findSubcategory(entry.category, entry.subcategory)
    if (sub?.note && !notes.includes(sub.note)) notes.push(sub.note)
  }
  return notes
}

export function needsNote(entries) {
  return (entries || []).some((entry) => findSubcategory(entry.category, entry.subcategory)?.requiresNote)
}

export function validateDraft(entries, note) {
  if (!entries?.length && !String(note || '').trim()) return 'Choose an issue or write a note.'
  if (needsNote(entries) && !String(note || '').trim()) return 'Write a note for the custom correction.'
  for (const entry of entries || []) {
    if (!findSubcategory(entry.category, entry.subcategory)) return 'Choose a listed issue.'
  }
  return ''
}

export function categoryCounts(issues) {
  const counts = Object.fromEntries(allCategories().map((category) => [category.id, 0]))
  let notes = 0
  for (const issue of issues || []) {
    const entries = issueEntries(issue)
    if (!entries.length) notes += 1
    for (const entry of entries) {
      if (counts[entry.category] != null) counts[entry.category] += 1
      else counts[entry.category] = 1
    }
  }
  return { counts, notes }
}

export function issueCovers(issue, surah, ayah, wordPos, letterIndex, letterCount) {
  if (!issue || issue.surah_no !== surah || issue.ayah_no !== ayah) return false
  const scope = issue.scope || 'harf'
  if (scope === 'session') return false
  if (scope === 'ayah') return true
  const startWord = Number(issue.word_pos) || 0
  const endWord = Number(issue.word_end || issue.word_pos) || startWord
  if (wordPos < startWord || wordPos > endWord) return false
  if (scope === 'word' && startWord === endWord) return true
  if (wordPos > startWord && wordPos < endWord) return true
  const startLetter = wordPos === startWord ? Math.max(0, Number(issue.letter_index) || 0) : 0
  const endLetter =
    wordPos === endWord
      ? issue.letter_end == null
        ? scope === 'word'
          ? letterCount - 1
          : Math.max(0, Number(issue.letter_index) || 0)
        : Number(issue.letter_end)
      : letterCount - 1
  return letterIndex >= startLetter && letterIndex <= endLetter
}

function weekKey(iso) {
  const [year, month, day] = String(iso || '').split('-').map(Number)
  if (!year || !month || !day) return ''
  const date = new Date(year, month - 1, day)
  const weekday = date.getDay() || 7
  date.setDate(date.getDate() - weekday + 1)
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${mm}-${dd}`
}

function countBy(items, keyFn) {
  const map = new Map()
  for (const item of items) {
    const key = keyFn(item)
    if (!key) continue
    map.set(key, (map.get(key) || 0) + 1)
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
}

function focusLine(entry, letter) {
  if (entry.category === 'makharij' && letter) return `Focus on correct pronunciation of ${letterName(letter)}.`
  if (entry.category === 'ghunnah') return 'Improve Ghunnah duration.'
  if (entry.category === 'madd') return 'Maintain correct Madd duration.'
  if (entry.category === 'tafkheem') return 'Practise Tafkheem and Tarqeeq of Raa.'
  if (entry.category === 'hifz') return 'Revise the ayahs where words were missed or changed.'
  if (entry.category === 'rawani') return 'Practise a steady, fluent pace.'
  return `Practise ${entry.label}.`
}

const LETTER_NAMES = {
  ث: 'Thaa',
  ص: 'Saad',
  ق: 'Qaaf',
  ح: 'Haa',
  ع: 'Ain',
  ذ: 'Dhaal',
  ظ: 'Zaa',
  ض: 'Daad',
  ط: 'Taa',
  ر: 'Raa',
  ت: 'Taa',
  ك: 'Kaaf',
  س: 'Seen',
}

function letterName(letter) {
  return LETTER_NAMES[letter] || letter
}

/** Insights from recorded corrections only. assessedDays is the number of class dates with corrections. */
export function buildTajweedInsights(issues, assessedSessions = 0) {
  const rows = issues || []
  const pending = rows.filter((issue) => issueStatus(issue) === 'pending')
  const practised = rows.filter((issue) => issueStatus(issue) === 'practised')
  const verified = rows.filter((issue) => issueStatus(issue) === 'verified')
  const entries = rows.flatMap((issue) =>
    issueEntries(issue).map((entry) => ({ ...entry, issue, letter: baseLetter(issue.letter_text) })),
  )
  const unresolved = pending.flatMap((issue) =>
    issueEntries(issue).map((entry) => ({ ...entry, issue, letter: baseLetter(issue.letter_text) })),
  )
  const days = new Set(rows.map((issue) => String(issue.session_date || issue.created_at || '').slice(0, 10)).filter(Boolean))
  const assessed = assessedSessions || days.size
  const byWeek = countBy(rows, (issue) => weekKey(String(issue.session_date || issue.created_at || '').slice(0, 10)))
  const byMonth = countBy(rows, (issue) => String(issue.session_date || issue.created_at || '').slice(0, 7))
  const focus = []
  for (const [label, count] of countBy(unresolved, (entry) => `${entry.category}|${entry.subcategory || ''}|${entry.category === 'makharij' ? entry.letter : ''}`)) {
    if (focus.length >= 4) break
    const [category, subcategory, letter] = label.split('|')
    const entry = unresolved.find(
      (item) => item.category === category && (item.subcategory || '') === subcategory && (category !== 'makharij' || item.letter === letter),
    )
    if (entry) focus.push({ text: focusLine(entry, letter), count })
  }

  return {
    total: rows.length,
    pending: pending.length,
    practised: practised.length,
    verified: verified.length,
    assessed,
    perAssessed: assessed ? Number((rows.length / assessed).toFixed(1)) : null,
    categories: countBy(entries, (entry) => categoryLabel(entry.category)).slice(0, 8),
    letters: countBy(
      entries.filter((entry) => entry.letter),
      (entry) => entry.letter,
    ).slice(0, 6),
    pronunciation: countBy(
      entries.filter((entry) => entry.category === 'makharij' || entry.category === 'sifaat'),
      (entry) => entry.label,
    ).slice(0, 6),
    frequent: countBy(entries, (entry) => entry.label).slice(0, 6),
    weeks: byWeek.slice(0, 6),
    months: byMonth.slice(0, 6),
    focus,
  }
}
