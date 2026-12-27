import { useEffect, useState } from 'react'
import { ISSUE_TYPES } from '../../services/mushaf'

export default function IssueDialog({ huruf, onClose, onSave, onDelete, saving }) {
  const existing = huruf?.issue
  const [types, setTypes] = useState([])
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setTypes(existing?.issue_types || [])
    setNote(existing?.note || '')
    setError('')
  }, [huruf, existing])

  if (!huruf) return null

  function toggle(id) {
    setTypes((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]))
  }

  async function save() {
    if (!types.length && !note.trim()) {
      setError('Choose a tajweed issue or write a note.')
      return
    }
    setError('')
    await onSave({ types, note: note.trim() })
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div className="modal-card issue-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="issue-title">
        <h3 id="issue-title">
          Mark this huruf{' '}
          <span className="issue-hurf" dir="rtl" lang="ar">
            {huruf.letter}
          </span>
        </h3>
        <p className="issue-word" dir="rtl" lang="ar">
          {huruf.text}
          <small>
            {huruf.surah}:{huruf.ayah}
          </small>
        </p>

        <span className="sp-label">Tajweed issue</span>
        <div className="issue-types">
          {ISSUE_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`issue-type${types.includes(t.id) ? ' issue-type--on' : ''}`}
              aria-pressed={types.includes(t.id)}
              onClick={() => toggle(t.id)}
            >
              {t.label}
              <small dir="rtl">{t.urdu}</small>
            </button>
          ))}
        </div>

        <label className="issue-note">
          Note for the student
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Hold the madd for 4 counts"
          />
        </label>

        {error && (
          <p className="login-error" role="alert">
            {error}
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
