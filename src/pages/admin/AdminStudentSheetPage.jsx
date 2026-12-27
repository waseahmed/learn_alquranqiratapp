import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import Header from '../../components/Layout/Header'
import AdminNav from '../../components/Progress/AdminNav'
import EditStudentModal from '../../components/Progress/EditStudentModal'
import AssessmentTable, { StudentChip } from '../../components/Progress/AssessmentTable'
import ProgressSummary from '../../components/Progress/ProgressSummary'
import { useAuth } from '../../contexts/AuthContext'
import { groupByRound, summarizeSessions } from '../../services/assessment'
import {
  adminSetStudentLogin,
  adminSetStudentMentor,
  adminStudentSheet,
} from '../../services/studentPortal'

export default function AdminStudentSheetPage() {
  const { onMenuToggle, menuCollapsed } = useOutletContext()
  const { studentId } = useParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const { role, loading } = useAuth()
  const [student, setStudent] = useState(null)
  const [sessions, setSessions] = useState([])
  const [mentor, setMentor] = useState('')
  const [mentorSaved, setMentorSaved] = useState(false)
  const [error, setError] = useState('')
  const [fetching, setFetching] = useState(true)

  const load = useCallback(async () => {
    setFetching(true)
    const { data, error: loadError } = await adminStudentSheet(studentId)
    setFetching(false)
    if (loadError) {
      setError(loadError.message || 'Could not load this student.')
      return
    }
    setError('')
    setStudent(data?.student || null)
    setMentor(data?.student?.mentor_name || '')
    setSessions(data?.sessions || [])
  }, [studentId])

  useEffect(() => {
    if (role === 'admin') load()
  }, [role, load])

  const summary = useMemo(() => summarizeSessions(sessions), [sessions])
  const rounds = useMemo(() => groupByRound(sessions), [sessions])

  function handleSaved(updated) {
    setSessions((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)))
  }

  async function saveMentor() {
    const { error: mentorError } = await adminSetStudentMentor(studentId, mentor)
    if (mentorError) setError(mentorError.message || 'Could not save mentor.')
    else {
      setMentorSaved(true)
      setStudent((s) => ({ ...s, mentor_name: mentor.trim() || null }))
    }
  }

  async function toggleLogin() {
    const next = !student.login_enabled
    const { error: toggleError } = await adminSetStudentLogin(studentId, next)
    if (toggleError) setError(toggleError.message || 'Could not update login.')
    else setStudent((s) => ({ ...s, login_enabled: next }))
  }

  if (loading) return null
  if (role !== 'admin') return <Navigate to="/practice" replace />

  return (
    <section className="guide admin-sheet">
      <Header
        title={student?.full_name || 'Student'}
        subtitle="Mentor assessment sheet"
        onMenuToggle={onMenuToggle}
        menuCollapsed={menuCollapsed}
      />
      <AdminNav />

      <Link to="/admin/progress" className="admin-back">
        ← All students
      </Link>
      {studentId && (
        <Link to={`/admin/corrections?student=${studentId}`} className="admin-back">
          Mark huruf corrections →
        </Link>
      )}

      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}

      {fetching && !student ? (
        <p className="live-muted">Loading…</p>
      ) : student ? (
        <>
          <div className="sheet-head">
            <StudentChip name={student.full_name} photoPath={student.photo_path} size={56} />
            <div className="sheet-head-info">
              <span>{student.mobile}</span>
              <span>
                {student.is_hafiz
                  ? 'Hafiz'
                  : student.completed_paras?.length
                    ? `Hifz paras: ${student.completed_paras.join(', ')}`
                    : 'Not a Hafiz'}
              </span>
              <span>
                {summary.total} sessions / {summary.rakahs} Rak&apos;ahs
              </span>
            </div>
            <div className="sheet-head-mentor">
              <label htmlFor="sheet-mentor">Mentor</label>
              <div className="sheet-mentor-row">
                <input
                  id="sheet-mentor"
                  value={mentor}
                  placeholder="e.g. Hafiz Mutahir"
                  onChange={(e) => {
                    setMentor(e.target.value)
                    setMentorSaved(false)
                  }}
                />
                <button
                  type="button"
                  className="btn ghost"
                  onClick={saveMentor}
                  disabled={mentor.trim() === (student.mentor_name || '')}
                >
                  {mentorSaved ? 'Saved ✓' : 'Save'}
                </button>
              </div>
            </div>
            <label className="login-switch">
              <input type="checkbox" checked={Boolean(student.login_enabled)} onChange={toggleLogin} />
              <span className="login-switch-track" aria-hidden />
              <span className="login-switch-text">
                {student.login_enabled ? 'Login on' : 'Login off'}
              </span>
            </label>
            <button type="button" className="btn ghost" onClick={() => setEditing(true)}>
              Edit details
            </button>
          </div>

          {editing && (
            <EditStudentModal
              student={student}
              onClose={() => setEditing(false)}
              onSaved={(updated) => {
                setStudent((s) => ({ ...s, ...updated }))
                setMentor(updated.mentor_name || '')
                setEditing(false)
              }}
              onDeleted={() => navigate('/admin/progress', { replace: true })}
            />
          )}

          <ProgressSummary summary={summary} />

          {sessions.length === 0 ? (
            <p className="live-muted">
              No plan yet. Upload the Taraweeh plan from{' '}
              <Link to="/admin/import">Import &amp; templates</Link>.
            </p>
          ) : (
            rounds.map((r) => (
              <div key={r.roundNo} className="assess-round">
                <h3 className="assess-round-title">{r.title || `Round ${r.roundNo}`}</h3>
                <AssessmentTable sessions={r.sessions} editable onSaved={handleSaved} />
              </div>
            ))
          )}
        </>
      ) : null}
    </section>
  )
}
