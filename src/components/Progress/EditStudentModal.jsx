import { useEffect, useMemo, useState } from 'react'
import {
  adminDeleteStudent,
  adminUpdateStudent,
  normalizeMobile,
  studentPhotoUrl,
} from '../../services/studentPortal'

const PARAS = Array.from({ length: 30 }, (_, i) => i + 1)

export default function EditStudentModal({ student, onClose, onSaved, onDeleted }) {
  const [fullName, setFullName] = useState(student.full_name || '')
  const [dateOfBirth, setDateOfBirth] = useState(student.date_of_birth || '')
  const [mobile, setMobile] = useState(student.mobile || '')
  const [isHafiz, setIsHafiz] = useState(Boolean(student.is_hafiz))
  const [paras, setParas] = useState(student.completed_paras || [])
  const [mentor, setMentor] = useState(student.mentor_name || '')
  const [status, setStatus] = useState(student.status || 'approved')
  const [loginEnabled, setLoginEnabled] = useState(student.login_enabled !== false)
  const [newPhoto, setNewPhoto] = useState(null)
  const [clearPhoto, setClearPhoto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const newPhotoUrl = useMemo(() => (newPhoto ? URL.createObjectURL(newPhoto) : ''), [newPhoto])
  useEffect(() => () => newPhotoUrl && URL.revokeObjectURL(newPhotoUrl), [newPhotoUrl])

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const currentPhoto = clearPhoto ? '' : newPhotoUrl || studentPhotoUrl(student.photo_path)

  function togglePara(n) {
    setParas((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]))
  }

  async function handleSave(e) {
    e.preventDefault()
    setError('')
    const digits = normalizeMobile(mobile)
    if (!fullName.trim()) return setError('Name is required.')
    if (digits.length < 10 || digits.length > 15) return setError('Enter a valid mobile number.')
    setBusy(true)
    const { data, error: saveError } = await adminUpdateStudent(
      student.id,
      {
        fullName,
        dateOfBirth,
        mobile: digits,
        isHafiz,
        completedParas: paras,
        mentor,
        status,
        loginEnabled,
        clearPhoto,
      },
      newPhoto,
    )
    setBusy(false)
    if (saveError) {
      setError(saveError.message || 'Could not save changes.')
      return
    }
    onSaved(data)
  }

  async function handleDelete() {
    setBusy(true)
    setError('')
    const { error: deleteError } = await adminDeleteStudent(student.id)
    setBusy(false)
    if (deleteError) {
      setError(deleteError.message || 'Could not delete this student.')
      setConfirmingDelete(false)
      return
    }
    onDeleted(student.id)
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="edit-student-title">
        <div className="modal-head">
          <h3 id="edit-student-title">Edit student</h3>
          <button type="button" className="modal-x" onClick={onClose} disabled={busy} aria-label="Close">
            ×
          </button>
        </div>

        <form className="login-form register-form modal-form" onSubmit={handleSave}>
          <label htmlFor="edit-name">Full name</label>
          <input
            id="edit-name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={busy}
          />

          <div className="register-row">
            <div>
              <label htmlFor="edit-dob">Date of birth</label>
              <input
                id="edit-dob"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                disabled={busy}
              />
            </div>
            <div>
              <label htmlFor="edit-mobile">Mobile number</label>
              <input
                id="edit-mobile"
                type="tel"
                inputMode="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                disabled={busy}
              />
            </div>
          </div>

          <div className="register-row">
            <div>
              <label htmlFor="edit-mentor">Mentor</label>
              <input
                id="edit-mentor"
                value={mentor}
                placeholder="e.g. Hafiz Mutahir"
                onChange={(e) => setMentor(e.target.value)}
                disabled={busy}
              />
            </div>
            <div>
              <label htmlFor="edit-status">Status</label>
              <select
                id="edit-status"
                className="modal-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={busy}
              >
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          <fieldset className="register-fieldset">
            <legend>Is a Hafiz?</legend>
            <div className="register-choice">
              <label>
                <input
                  type="radio"
                  name="edit-hafiz"
                  checked={isHafiz}
                  onChange={() => setIsHafiz(true)}
                  disabled={busy}
                />
                Yes
              </label>
              <label>
                <input
                  type="radio"
                  name="edit-hafiz"
                  checked={!isHafiz}
                  onChange={() => setIsHafiz(false)}
                  disabled={busy}
                />
                No
              </label>
            </div>
          </fieldset>

          {!isHafiz && (
            <fieldset className="register-fieldset">
              <legend>Paras with Hifz completed</legend>
              <div className="para-grid">
                {PARAS.map((n) => (
                  <label key={n} className={`para-chip${paras.includes(n) ? ' para-chip--on' : ''}`}>
                    <input
                      type="checkbox"
                      checked={paras.includes(n)}
                      onChange={() => togglePara(n)}
                      disabled={busy}
                    />
                    {n}
                  </label>
                ))}
              </div>
              <p className="register-hint">
                {paras.length ? `${paras.length} para(s) selected` : 'None selected.'}
              </p>
            </fieldset>
          )}

          <div className="register-photo">
            <label htmlFor="edit-photo">Photo</label>
            <div className="register-photo-row">
              {currentPhoto ? (
                <img src={currentPhoto} alt="" className="register-photo-preview" />
              ) : (
                <span className="register-photo-preview register-photo-preview--empty" aria-hidden>
                  +
                </span>
              )}
              <input
                id="edit-photo"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  setNewPhoto(e.target.files?.[0] || null)
                  setClearPhoto(false)
                }}
                disabled={busy}
              />
            </div>
            {student.photo_path && !newPhoto && (
              <label className="modal-check">
                <input
                  type="checkbox"
                  checked={clearPhoto}
                  onChange={(e) => setClearPhoto(e.target.checked)}
                  disabled={busy}
                />
                Remove current photo
              </label>
            )}
          </div>

          <label className="login-switch modal-login">
            <input
              type="checkbox"
              checked={loginEnabled}
              onChange={(e) => setLoginEnabled(e.target.checked)}
              disabled={busy}
            />
            <span className="login-switch-track" aria-hidden />
            <span className="login-switch-text">
              {loginEnabled ? 'Login on — can sign in with mobile' : 'Login off — cannot sign in'}
            </span>
          </label>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy && !confirmingDelete ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>

        <div className="modal-danger">
          {!confirmingDelete ? (
            <>
              <div>
                <strong>Delete student</strong>
                <p>Permanently removes this student, their photo and all assessment scores.</p>
              </div>
              <button
                type="button"
                className="btn danger"
                onClick={() => setConfirmingDelete(true)}
                disabled={busy}
              >
                Delete…
              </button>
            </>
          ) : (
            <div className="modal-confirm" role="alertdialog" aria-label="Confirm delete">
              <p>
                Delete <strong>{student.full_name}</strong>? This cannot be undone — their plan and
                all scores will be lost.
              </p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={busy}
                >
                  No, keep student
                </button>
                <button type="button" className="btn danger solid" onClick={handleDelete} disabled={busy}>
                  {busy ? 'Deleting…' : 'Yes, delete permanently'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
