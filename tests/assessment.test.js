import test from 'node:test'
import assert from 'node:assert/strict'
import { assignmentPages } from '../src/services/planAssignment.js'
import { letterIndexAt, letterRanges, withSurahOpenings } from '../src/services/mushaf.js'
import {
  baseLetter,
  buildTajweedInsights,
  hintsForLetter,
  issueCovers,
  issueEntries,
  issueStatus,
  validateDraft,
} from '../src/services/assessmentIssues.js'

test('Arabic grapheme selection keeps the letter and its harakaat together', () => {
  const word = 'بِسْمِ'
  const ranges = letterRanges(word)
  assert.equal(ranges.map((range) => range.letter).join('|'), 'بِ|سْ|مِ')
  assert.equal(word.slice(ranges[1].start, ranges[1].end), 'سْ')
  assert.equal(letterIndexAt(ranges, ranges[2].start), 2)
  assert.equal(baseLetter(ranges[0].letter), 'ب')
  assert.equal(word, 'بِسْمِ')
})

test('pronunciation suggestions prefer the selected Harf', () => {
  const hints = hintsForLetter('ثَ')
  assert.equal(hints[0].id, 'tha_seen')
  assert.ok(hints.some((hint) => hint.id === 'raa_vibrate'))
})

test('multiple issues can be selected and a custom correction needs a note', () => {
  const entries = [
    { category: 'madd', subcategory: 'madd_too_short' },
    { category: 'ghunnah', subcategory: 'ghunnah_short' },
  ]
  assert.equal(validateDraft(entries, ''), '')
  assert.equal(validateDraft([{ category: 'other', subcategory: 'other_custom' }], ''), '')
  assert.equal(validateDraft([], ''), '')
  assert.equal(validateDraft([{ category: 'madd', subcategory: null }]), '')
  assert.equal(validateDraft([{ category: 'nope', subcategory: null }]), 'Choose a listed issue.')
})

test('older corrections without subcategories still display', () => {
  const legacy = { issue_types: ['madd', 'waqf'], status: 'corrected', note: 'Hold it' }
  assert.deepEqual(
    issueEntries(legacy).map((entry) => entry.label),
    ['Madd', 'Waqf-o-Ibtida'],
  )
  assert.equal(issueStatus(legacy), 'practised')
  assert.equal(issueStatus({ status: 'open' }), 'pending')
})

test('a word or ayah correction covers the selected range', () => {
  const word = { surah_no: 2, ayah_no: 5, word_pos: 3, letter_index: -1, scope: 'word' }
  assert.equal(issueCovers(word, 2, 5, 3, 0, 4), true)
  assert.equal(issueCovers(word, 2, 5, 4, 0, 4), false)
  const ayah = { surah_no: 2, ayah_no: 5, scope: 'ayah' }
  assert.equal(issueCovers(ayah, 2, 5, 8, 1, 3), true)
  const range = { surah_no: 1, ayah_no: 1, word_pos: 1, letter_index: 0, letter_end: 1, scope: 'harf' }
  assert.equal(issueCovers(range, 1, 1, 1, 1, 3), true)
  assert.equal(issueCovers(range, 1, 1, 1, 2, 3), false)
})

test('insights and practice focus come only from recorded corrections', () => {
  const insights = buildTajweedInsights([
    {
      status: 'pending',
      session_date: '2026-12-28',
      letter_text: 'ثَ',
      issues: [{ type: 'tajweed', category: 'makharij', subcategory: 'makhraj_substitution' }],
    },
    {
      status: 'practised',
      session_date: '2026-12-21',
      letter_text: 'مٓ',
      issues: [{ type: 'tajweed', category: 'madd', subcategory: 'madd_too_short' }],
    },
  ])
  assert.equal(insights.total, 2)
  assert.equal(insights.pending, 1)
  assert.equal(insights.practised, 1)
  assert.equal(insights.assessed, 2)
  assert.equal(insights.perAssessed, 1)
  assert.match(insights.focus[0].text, /Thaa/)
  assert.equal(buildTajweedInsights([]).focus.length, 0)
})

test('each surah opens with its title and Bismillah, except At-Tawbah', () => {
  const start = (surah) => ({ line: 3, words: [{ surah, ayah: 1, wordPos: 1 }] })
  const kinds = (surah) => withSurahOpenings([start(surah)]).map((line) => line.kind || 'text')
  assert.deepEqual(kinds(1), ['title', 'bismillah'])
  assert.deepEqual(kinds(2), ['title', 'bismillah', 'text'])
  assert.deepEqual(kinds(9), ['title', 'text'])
  assert.equal(withSurahOpenings([{ line: 1, words: [{ surah: 2, ayah: 5, wordPos: 1 }] }]).length, 1)
})

test('Plan assignments map to mushaf pages', () => {
  const pages = assignmentPages({ assigned_para: 'La Yuhibbullah (6)', safha_range: '13–16' })
  assert.deepEqual(pages.map((p) => `${p.para}:${p.page}`), ['6:13', '6:14', '6:15', '6:16'])
  const split = assignmentPages({ assigned_para: "Qad Sami'allah (28) / Tabarakallazi (29)", safha_range: '19–20 / 1–2' })
  assert.deepEqual(split.map((p) => `${p.para}:${p.page}`), ['28:19', '28:20', '29:1', '29:2'])
  assert.deepEqual(assignmentPages({ assigned_para: 'Para 5', safha_range: '' }), [{ para: 5, page: 1 }])
  assert.deepEqual(assignmentPages({ assigned_para: '' }), [])
})