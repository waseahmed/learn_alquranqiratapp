import { useEffect, useMemo, useRef, useState } from 'react'
import { surahName } from '../../data/mushafPages'
import { RECITATION_CATEGORIES, TAJWEED_CATEGORIES, findCategory, findSubcategory } from '../../data/assessmentCatalog'
import {
  baseLetter,
  hintsForLetter,
  hintsForWord,
  issueEntries,
  suggestedNotes,
  validateDraft,
} from '../../services/assessmentIssues'
import { letterRanges } from '../../services/mushaf'

const SCOPES = [
  { id: 'word', label: 'This word' },
  { id: 'harf', label: 'This Harf' },
  { id: 'next', label: 'Next Harf' },
  { id: 'ayah', label: 'This Ayah' },
  { id: 'session', label: 'This session' },
]

function entryKey(entry) {
  return `${entry.category}:${entry.subcategory || ''}`
}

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
  const pendingScopeRef = useRef('')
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
    const pendingScope = pendingScopeRef.current
    pendingScopeRef.current = ''
    if (sameWord) {
      if (!existing) {
        setScope((prev) => {
          if (huruf.wholeWord) return prev === 'harf' || prev === 'next' ? 'word' : prev
          return prev === 'word' ? 'harf' : prev
        })
      }
      return
    }
    const saved = issueEntries(existing)
    setEntries(saved.filter((entry) => (entry.subcategory ? findSubcategory(entry.category, entry.subcategory) : findCategory(entry.category))))
    setNote(existing?.note || '')
    setTab(existing?.assessment_type === 'recitation' ? 'recitation' : 'tajweed')
    setScope(existing?.scope || pendingScope || (huruf?.letterIndex < 0 ? 'session' : huruf?.wholeWord ? 'word' : 'harf'))
    setCategoryId('')
    setError('')
  }, [huruf, existing])

  const categories = tab === 'recitation' ? RECITATION_CATEGORIES : TAJWEED_CATEGORIES
  const openCategory = categories.find((category) => category.id === categoryId)
  const isWord = scope === 'word'
  const hints = useMemo(
    () => (isWord && huruf?.ranges?.length ? hintsForWord(huruf.ranges.map((r) => r.letter)) : hintsForLetter(huruf?.letter)).slice(0, 4),
    [isWord, huruf?.ranges, huruf?.letter],
  )
  const notes = suggestedNotes(entries)
  const parts = isWord ? { before: '', letter: huruf?.text || '', after: '' } : wordParts(huruf?.text, Math.max(0, huruf?.letterIndex || 0))
  const sessionOnly = !huruf?.letter || huruf?.letterIndex < 0
  const canPick = !sessionOnly && onPickLetter && huruf?.ranges?.length > 0 && (!existing || Boolean(huruf.saved))
  const savedAt = (index) => huruf?.saved?.some((item) => (item.scope || 'harf') === 'harf' && item.letter_index === index)
  const savedWord = huruf?.saved?.some((item) => item.scope === 'word')

  if (!huruf) return null

  function addEntry(category, subcategory, type = tab) {
    setEntries((prev) => {
      if (prev.some((entry) => entry.subcategory === subcategory)) return prev
      const sub = findSubcategory(category, subcategory)
      const rest = prev.filter((entry) => entry.category !== category || entry.subcategory)
      return [...rest, { type, category, subcategory, label: sub?.label || subcategory }]
    })
    setError('')
  }

  function removeEntry(target) {
    setEntries((prev) => prev.filter((entry) => entryKey(entry) !== entryKey(target)))
  }

  function pickCategory(category) {
    const chosen = entries.filter((entry) => entry.category === category.id)
    if (!chosen.length) {
      setEntries((prev) => [...prev, { type: tab, category: category.id, subcategory: null, label: category.label }])
      setCategoryId(category.id)
      setError('')
    } else if (categoryId === category.id) {
      if (chosen.every((entry) => !entry.subcategory)) removeEntry(chosen[0])
      setCategoryId('')
    } else {
      setCategoryId(category.id)
    }
  }

  async function save() {
    const problem = validateDraft(entries)
    if (problem) {
      setError(problem)
      return
    }
    setError('')
    const types = [...new Set(entries.map((entry) => entry.category))]
    const assessmentType = !entries.length ? tab : entries.every((entry) => entry.type === 'recitation') ? 'recitation' : 'tajweed'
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
              {sessionOnly ? 'Mark this session' : isWord ? 'Mark this word' : 'Mark this Harf'}
              {!sessionOnly && !isWord && (
                <span className="issue-hurf" dir="rtl" lang="ar">
                  {huruf.letter}
                </span>
              )}
            </h3>
            <p className="issue-ref">
              {huruf.surah && huruf.ayah ? `${surahName(huruf.surah)} ${huruf.surah}:${huruf.ayah}` : 'Session correction'}
              {!sessionOnly && !isWord && huruf.letter ? (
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
          {canPick && (
            <div className="issue-picker">
              <button
                type="button"
                className={`issue-whole${isWord ? ' issue-letter--on' : ''}${savedWord ? ' issue-letter--saved' : ''}`}
                aria-pressed={isWord}
                onClick={() => {
                  onPickLetter(null)
                  setScope('word')
                }}
              >
                Whole word
              </button>
              <div className="issue-letters" dir="rtl" role="group" aria-label="Or choose one Harf">
                {huruf.ranges.map((range, index) => {
                  const on = !isWord && index === huruf.letterIndex
                  return (
                    <button
                      key={range.start}
                      type="button"
                      lang="ar"
                      className={`issue-letter${on ? ' issue-letter--on' : ''}${savedAt(index) ? ' issue-letter--saved' : ''}`}
                      aria-pressed={on}
                      onClick={() => {
                        onPickLetter(index)
                        setScope('harf')
                      }}
                    >
                      {range.letter}
                    </button>
                  )
                })}
              </div>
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
              <button
                key={item.id}
                type="button"
                className={scope === item.id ? 'issue-scope issue-scope--on' : 'issue-scope'}
                aria-pressed={scope === item.id}
                onClick={() => {
                  if (canPick && item.id === 'word' && !huruf.wholeWord) onPickLetter(null)
                  if (canPick && (item.id === 'harf' || item.id === 'next') && huruf.wholeWord) {
                    pendingScopeRef.current = item.id
                    onPickLetter(0)
                  }
                  setScope(item.id)
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <span className="sp-label">{tab === 'tajweed' ? 'Tajweed category' : 'Recitation category'} (optional)</span>
          <div className="issue-types">
            {categories.map((category) => {
              const chosen = entries.filter((entry) => entry.category === category.id)
              const count = chosen.filter((entry) => entry.subcategory).length
              const on = chosen.length > 0 || categoryId === category.id
              return (
                <button
                  key={category.id}
                  type="button"
                  className={`issue-type${on ? ' issue-type--on' : ''}`}
                  aria-pressed={on}
                  onClick={() => pickCategory(category)}
                >
                  <span>{category.label}</span>
                  <small dir="rtl" lang="ar">{category.urdu}</small>
                  {count > 0 && <b className="issue-type-count">{count}</b>}
                </button>
              )
            })}
          </div>

          {openCategory && (
            <div className="issue-subs" ref={subsRef} role="group" aria-label={openCategory.label}>
              <span className="sp-label issue-subs-label">{openCategory.label} detail (optional)</span>
              {openCategory.subcategories.map((sub) => {
                const picked = entries.find((entry) => entry.subcategory === sub.id)
                const on = Boolean(picked)
                return (
                  <button
                    key={sub.id}
                    type="button"
                    className={`issue-sub${on ? ' issue-sub--on' : ''}`}
                    aria-pressed={on}
                    onClick={() => {
                      if (!on) {
                        addEntry(openCategory.id, sub.id)
                        return
                      }
                      setEntries((prev) => {
                        const rest = prev.filter((entry) => entryKey(entry) !== entryKey(picked))
                        if (rest.some((entry) => entry.category === openCategory.id)) return rest
                        return [...rest, { type: tab, category: openCategory.id, subcategory: null, label: openCategory.label }]
                      })
                    }}
                  >
                    {sub.label}
                  </button>
                )
              })}
            </div>
          )}

          {tab === 'tajweed' && !sessionOnly && (categoryId === 'makharij' || categoryId === 'sifaat' || !categoryId) && (
            <div className="issue-hints">
              <span className="sp-label">Aam talaffuz ki ghaltiyan</span>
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

          {entries.length > 0 && (
            <div className="issue-chips">
              {entries.map((entry) => (
                <button key={entryKey(entry)} type="button" className="issue-chip" onClick={() => {
                    removeEntry(entry)
                    if (categoryId === entry.category && entries.filter((item) => item.category === entry.category).length === 1) setCategoryId('')
                  }}>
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
            Note for the student (optional)
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Hold the madd for 4 counts"
            />
          </label>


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
