import { useEffect, useMemo, useRef, useState } from 'react'
import { surahName } from '../../data/mushafPages'
import { RECITATION_CATEGORIES, TAJWEED_CATEGORIES, findSubcategory } from '../../data/assessmentCatalog'
import {
  baseLetter,
  hintsForLetter,
  issueEntries,
  needsNote,
  suggestedNotes,
  validateDraft,
} from '../../services/assessmentIssues'
import { letterRanges } from '../../services/mushaf'

const SCOPES = [
  { id: 'harf', label: 'This Harf' },
  { id: 'word', label: 'This word' },
  { id: 'next', label: 'Next Harf' },
  { id: 'ayah', label: 'This Ayah' },
  { id: 'session', label: 'This session' },
]

function wordParts(text, letterIndex) {
  const raw = String(text || '')
  const range = letterRanges(raw)[letterIndex]
  if (!range) return { before: '', letter: raw, after: '' }
  return { before: raw.slice(0, range.start), letter: raw.slice(range.start, range.end), after: raw.slice(range.end) }
}

export default function IssueDialog({ huruf, onClose, onSave, onDelete, onPickLetter, saving, saveError }) {
  const existing = huruf?.issue
  const [tab, setTab] = useState('tajweed')
  const [categoryId, setCategoryId] = useState('')
  const [scope, setScope] = useState('harf')
  const [entries, setEntries] = useState([])
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const subsRef = useRef(null)
  const lastWordRef = useRef('')
  const open = Boolean(huruf)

  useEffect(() => {
    if (!open) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  useEffect(() => {
    if (categoryId) subsRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [categoryId])

  useEffect(() => {
    const wordKey = huruf ? `${huruf.surah}:${huruf.ayah}:${huruf.wordPos}:${existing?.id || ''}` : ''
    const sameWord = wordKey && wordKey === lastWordRef.current
    lastWordRef.current = wordKey
    if (sameWord) return
    const saved = issueEntries(existing)
    setEntries(saved.filter((entry) => entry.subcategory))
    setNote(existing?.note || '')
    setTab(existing?.assessment_type === 'recitation' ? 'recitation' : 'tajweed')
    setScope(existing?.scope || (huruf?.letterIndex < 0 ? 'session' : 'harf'))
    setCategoryId('')
    setError('')
  }, [huruf, existing])

  const categories = tab === 'recitation' ? RECITATION_CATEGORIES : TAJWEED_CATEGORIES
  const openCategory = categories.find((category) => category.id === categoryId)
  const hints = useMemo(() => hintsForLetter(huruf?.letter).slice(0, 4), [huruf?.letter])
  const notes = suggestedNotes(entries)
  const parts = wordParts(huruf?.text, Math.max(0, huruf?.letterIndex || 0))
  const sessionOnly = !huruf?.letter || huruf?.letterIndex < 0

  if (!huruf) return null

  function addEntry(category, subcategory, type = tab) {
    setEntries((prev) => {
      if (prev.some((entry) => entry.subcategory === subcategory)) return prev
      const sub = findSubcategory(category, subcategory)
      return [...prev, { type, category, subcategory, label: sub?.label || subcategory }]
    })
    setError('')
  }

  function removeEntry(subcategory) {
    setEntries((prev) => prev.filter((entry) => entry.subcategory !== subcategory))
  }

  async function save() {
    const problem = validateDraft(entries, note)
    if (problem) {
      setError(problem)
      return
    }
    setError('')
    const types = [...new Set(entries.map((entry) => entry.category))]
    const assessmentType = entries.some((entry) => entry.type === 'recitation') && entries.every((entry) => entry.type === 'recitation')
      ? 'recitation'
      : 'tajweed'
    await onSave({
      types,
      issues: entries.map(({ type, category, subcategory }) => ({ type, category, subcategory })),
      note: note.trim(),
      scope: scope === 'next' ? 'harf' : scope,
      assessmentType,
      letterEnd:
        scope === 'next'
          ? Math.min((huruf.letterIndex || 0) + 1, Math.max(0, (huruf.ranges?.length || 1) - 1))
          : scope === 'word'
            ? Math.max(0, (huruf.ranges?.length || 1) - 1)
            : huruf.letterIndex,
      wordEnd: huruf.wordPos,
    })
  }

  return (
    <div className="modal-backdrop issue-backdrop" onClick={onClose} role="presentation">
      <div className="modal-card issue-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="issue-title">
        <div className="issue-dialog-head">
          <div className="issue-dialog-title">
            <h3 id="issue-title">
              {sessionOnly ? 'Mark this session' : 'Mark this Harf'}
              {!sessionOnly && (
                <span className="issue-hurf" dir="rtl" lang="ar">
                  {huruf.letter}
                </span>
              )}
            </h3>
            <p className="issue-ref">
              {huruf.surah && huruf.ayah ? `${surahName(huruf.surah)} ${huruf.surah}:${huruf.ayah}` : 'Session correction'}
              {!sessionOnly && huruf.letter ? (
                <>
                  {' · '}
                  <bdi dir="rtl" lang="ar">{baseLetter(huruf.letter)}</bdi>
                </>
              ) : null}
            </p>
          </div>
          {!sessionOnly && (
            <p className="issue-word" dir="rtl" lang="ar">
              <span>{parts.before}</span>
              <mark>{parts.letter}</mark>
              <span>{parts.after}</span>
            </p>
          )}
          <button type="button" className="issue-close" onClick={onClose} aria-label="Close" disabled={saving}>
            ×
          </button>
        </div>

        <div className="issue-dialog-body">
          {!sessionOnly && !existing && onPickLetter && huruf.ranges?.length > 1 && (
            <div className="issue-letters" dir="rtl" role="group" aria-label="Choose the Harf">
              {huruf.ranges.map((range, index) => (
                <button
                  key={range.start}
                  type="button"
                  lang="ar"
                  className={`issue-letter${index === huruf.letterIndex ? ' issue-letter--on' : ''}`}
                  aria-pressed={index === huruf.letterIndex}
                  onClick={() => onPickLetter(index)}
                >
                  {range.letter}
                </button>
              ))}
            </div>
          )}
          <div className="issue-tabs" role="tablist" aria-label="Assessment type">
            <button type="button" role="tab" aria-selected={tab === 'tajweed'} className={tab === 'tajweed' ? 'issue-tab issue-tab--on' : 'issue-tab'} onClick={() => { setTab('tajweed'); setCategoryId('') }}>
              Tajweed Issues
            </button>
            <button type="button" role="tab" aria-selected={tab === 'recitation'} className={tab === 'recitation' ? 'issue-tab issue-tab--on' : 'issue-tab'} onClick={() => { setTab('recitation'); setCategoryId('') }}>
              Recitation Issues
            </button>
          </div>

          <div className="issue-scopes" role="group" aria-label="Applies to">
            {SCOPES.filter((item) => !sessionOnly || item.id === 'ayah' || item.id === 'session').map((item) => (
              <button key={item.id} type="button" className={scope === item.id ? 'issue-scope issue-scope--on' : 'issue-scope'} onClick={() => setScope(item.id)}>
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'tajweed' && !sessionOnly && (categoryId === 'makharij' || categoryId === 'sifaat' || !categoryId) && (
            <div className="issue-hints">
              <span className="sp-label">Common pronunciation</span>
              <div className="issue-hint-list">
                {hints.map((hint) => (
                  <button
                    key={hint.id}
                    type="button"
                    className="issue-hint"
                    onClick={() => {
                      addEntry(hint.category, hint.subcategory, 'tajweed')
                      setCategoryId(hint.category)
                      if (!note.trim() && hint.note) setNote(hint.note)
                    }}
                  >
                    {hint.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <span className="sp-label">{tab === 'tajweed' ? 'Tajweed category' : 'Recitation category'}</span>
          <div className="issue-types">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                className={`issue-type${categoryId === category.id ? ' issue-type--on' : ''}`}
                aria-pressed={categoryId === category.id}
                onClick={() => setCategoryId(category.id)}
              >
                <span>{category.label}</span>
                <small dir="rtl" lang="ar">{category.urdu}</small>
              </button>
            ))}
          </div>

          {openCategory && (
            <div className="issue-subs" ref={subsRef}>
              {openCategory.subcategories.map((sub) => {
                const on = entries.some((entry) => entry.subcategory === sub.id)
                return (
                  <button
                    key={sub.id}
                    type="button"
                    className={`issue-sub${on ? ' issue-sub--on' : ''}`}
                    aria-pressed={on}
                    onClick={() => (on ? removeEntry(sub.id) : addEntry(openCategory.id, sub.id))}
                  >
                    {sub.label}
                  </button>
                )
              })}
            </div>
          )}

          {entries.length > 0 && (
            <div className="issue-chips">
              {entries.map((entry) => (
                <button key={entry.subcategory} type="button" className="issue-chip" onClick={() => removeEntry(entry.subcategory)}>
                  {entry.label}
                  <span aria-hidden>×</span>
                </button>
              ))}
            </div>
          )}

          {notes.length > 0 && (
            <div className="issue-notesuggest">
              {notes.map((item) => (
                <button key={item} type="button" className="issue-hint" onClick={() => setNote(item)}>
                  {item}
                </button>
              ))}
            </div>
          )}

          <label className="issue-note">
            Note for the student
            {needsNote(entries) ? ' (required)' : ''}
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Hold the madd for 4 counts"
            />
          </label>

          {existing && !existing.issues?.length && existing.issue_types?.length > 0 && entries.length === 0 && (
            <p className="live-muted">This earlier correction used: {existing.issue_types.join(', ')}. Choose the specific issue to update it.</p>
          )}

        </div>

        {(error || saveError) && (
          <p className="login-error issue-error" role="alert">
            {error || saveError}
          </p>
        )}

        <div className="modal-actions">
          {existing && (
            <button type="button" className="btn ghost issue-delete" onClick={onDelete} disabled={saving}>
              Remove
            </button>
          )}
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : existing ? 'Update' : 'Save for student'}
          </button>
        </div>
      </div>
    </div>
  )
}
