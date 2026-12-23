import { useEffect, useState } from 'react'
import { adminSaveScore, studentPhotoUrl } from '../../services/studentPortal'
import {
  SCORE_FIELDS,
  SCORE_MAX,
  SCORE_MIN,
  formatScore,
  formatShortDate,
  sessionAverage,
} from '../../services/assessment'

function toDraft(session) {
  const d = {}
  for (const f of SCORE_FIELDS) d[f.key] = session[f.key] ?? ''
  d.prompts = session.prompts ?? ''
  d.corrections = session.corrections ?? ''
  return d
}

function numOrNull(v) {
  if (v === '' || v == null) return null
  const n = Number(v)
  return Number.isFinite(n) ? Math.round(n) : null
}

function scoreClass(v) {
  if (v == null || v === '') return ''
  const n = Number(v)
  if (n >= 8) return ' score--high'
  if (n >= 5) return ' score--mid'
  return ' score--low'
}

function EditableRow({ session, showStudent, onSaved }) {
  const [draft, setDraft] = useState(() => toDraft(session))
  const [state, setState] = useState('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    setDraft(toDraft(session))
  }, [session])

  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(session))

  function setField(key, value) {
    setDraft((d) => ({ ...d, [key]: value }))
    setState('idle')
  }

  async function save() {
    for (const f of SCORE_FIELDS) {
      const n = numOrNull(draft[f.key])
      if (n != null && (n < SCORE_MIN || n > SCORE_MAX)) {
        setError(`${f.short} must be ${SCORE_MIN}–${SCORE_MAX}`)
        setState('error')
        return
      }
    }
    setState('saving')
    setError('')
    const payload = { corrections: draft.corrections, prompts: numOrNull(draft.prompts) }
    for (const f of SCORE_FIELDS) payload[f.key] = numOrNull(draft[f.key])
    const { data, error: saveError } = await adminSaveScore(session.id, payload)
    if (saveError) {
      setError(saveError.message || 'Save failed')
      setState('error')
      return
    }
    setState('saved')
    onSaved?.({ ...session, ...data })
  }

  const avg = sessionAverage(
    Object.fromEntries(SCORE_FIELDS.map((f) => [f.key, numOrNull(draft[f.key])])),
  )

  return (
    <tr className={session.scored_at ? 'assess-row--scored' : ''}>
      {showStudent && (
        <td className="assess-student">
          <StudentChip name={session.full_name} photoPath={session.photo_path} />
        </td>
      )}
      <PlanCells session={session} />
      <td>
        <input
          className="assess-input assess-input--prompts"
          type="number"
          min="0"
          inputMode="numeric"
          value={draft.prompts}
          onChange={(e) => setField('prompts', e.target.value)}
          aria-label="Prompts"
        />
      </td>
      {SCORE_FIELDS.map((f) => (
        <td key={f.key}>
          <input
            className={`assess-input${scoreClass(draft[f.key])}`}
            type="number"
            min={SCORE_MIN}
            max={SCORE_MAX}
            inputMode="numeric"
            value={draft[f.key]}
            onChange={(e) => setField(f.key, e.target.value)}
            aria-label={f.label}
            title={f.label}
          />
        </td>
      ))}
      <td className="assess-avg">{formatScore(avg)}</td>
      <td>
        <input
          className="assess-input assess-input--notes"
          type="text"
          value={draft.corrections}
          onChange={(e) => setField('corrections', e.target.value)}
          placeholder="Corrections / ayah"
          aria-label="Corrections"
        />
      </td>
      <td className="assess-save">
        <button
          type="button"
          className={`btn ${dirty ? 'primary' : 'ghost'} assess-save-btn`}
          disabled={!dirty || state === 'saving'}
          onClick={save}
        >
          {state === 'saving' ? 'Saving…' : state === 'saved' && !dirty ? 'Saved ✓' : 'Save'}
        </button>
        {state === 'error' && <div className="assess-error">{error}</div>}
      </td>
    </tr>
  )
}

function PlanCells({ session }) {
  return (
    <>
      <td className="assess-date">
        {formatShortDate(session.practice_date)}
        {['absent', 'late', 'excused'].includes(session.attendance) && (
          <span className={`att-badge att-badge--${session.attendance}`}>{session.attendance}</span>
        )}
      </td>
      <td>{session.taraweeh_session || '–'}</td>
      <td className="assess-para">{session.assigned_para || '–'}</td>
      <td>{session.safha_range || '–'}</td>
      <td>{session.rakah_range || '–'}</td>
    </>
  )
}

function ReadOnlyRow({ session, showStudent }) {
  const avg = sessionAverage(session)
  return (
    <tr className={session.scored_at ? 'assess-row--scored' : ''}>
      {showStudent && (
        <td className="assess-student">
          <StudentChip name={session.full_name} photoPath={session.photo_path} />
        </td>
      )}
      <PlanCells session={session} />
      <td>{session.prompts ?? '–'}</td>
      {SCORE_FIELDS.map((f) => (
        <td key={f.key}>
          <span className={`assess-score${scoreClass(session[f.key])}`}>
            {formatScore(session[f.key])}
          </span>
        </td>
      ))}
      <td className="assess-avg">{formatScore(avg)}</td>
      <td className="assess-notes">{session.corrections || ''}</td>
    </tr>
  )
}

export function StudentChip({ name, photoPath, size = 30 }) {
  const url = studentPhotoUrl(photoPath)
  return (
    <span className="student-chip">
      {url ? (
        <img src={url} alt="" style={{ width: size, height: size }} />
      ) : (
        <span className="student-chip-fallback" style={{ width: size, height: size }} aria-hidden>
          {(name || 'S').slice(0, 1).toUpperCase()}
        </span>
      )}
      <span>{name}</span>
    </span>
  )
}

export default function AssessmentTable({ sessions, editable = false, showStudent = false, onSaved }) {
  if (!sessions.length) {
    return <p className="live-muted">No sessions in the plan yet.</p>
  }
  return (
    <div className="assess-wrap">
      <table className="assess-table">
        <thead>
          <tr>
            {showStudent && <th>Student</th>}
            <th>Date</th>
            <th>Taraweeh</th>
            <th>Assigned para</th>
            <th>Safha</th>
            <th>Rak&apos;ahs</th>
            <th>Prompts</th>
            {SCORE_FIELDS.map((f) => (
              <th key={f.key} title={f.label}>
                {f.short}
              </th>
            ))}
            <th title="Average of the six scores">Avg</th>
            <th>Corrections / Ayah</th>
            {editable && <th aria-label="Save" />}
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) =>
            editable ? (
              <EditableRow key={s.id} session={s} showStudent={showStudent} onSaved={onSaved} />
            ) : (
              <ReadOnlyRow key={s.id} session={s} showStudent={showStudent} />
            ),
          )}
        </tbody>
      </table>
      <p className="assess-legend">
        Scores {SCORE_MIN}–{SCORE_MAX}.{' '}
        {SCORE_FIELDS.map((f) => `${f.short} = ${f.label}`).join(', ')}.
      </p>
    </div>
  )
}
