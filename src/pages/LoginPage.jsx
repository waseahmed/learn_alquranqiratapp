import { useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useStudentSession } from '../contexts/StudentSessionContext'
import { APP_NAME, APP_TAGLINE, PORTAL_NAME } from '../config'
import {
  lookupStudentsByPhone,
  normalizeMobile,
  registerStudent,
  studentPhotoUrl,
  uploadStudentPhoto,
} from '../services/studentPortal'

const PARAS = Array.from({ length: 30 }, (_, i) => i + 1)

function StudentAvatar({ name, photoPath, size = 48 }) {
  const url = studentPhotoUrl(photoPath)
  const initial = (name || 'S').slice(0, 1).toUpperCase()
  return url ? (
    <img src={url} alt="" className="student-pick-avatar" style={{ width: size, height: size }} />
  ) : (
    <span
      className="student-pick-avatar student-pick-avatar--fallback"
      style={{ width: size, height: size }}
      aria-hidden
    >
      {initial}
    </span>
  )
}

function StudentLoginForm({ onSignedIn, onGoRegister }) {
  const [mobile, setMobile] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [choices, setChoices] = useState([])

  async function handleLookup(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    setChoices([])
    const digits = normalizeMobile(mobile)
    if (digits.length < 10) {
      setError('Enter your full mobile number.')
      return
    }
    setBusy(true)
    const { data, error: lookupError } = await lookupStudentsByPhone(digits)
    setBusy(false)
    if (lookupError) {
      setError(lookupError.message || 'Could not check that number.')
      return
    }
    const students = data?.students || []
    if (students.length === 1) {
      onSignedIn({ ...students[0], mobile: digits })
      return
    }
    if (students.length > 1) {
      setChoices(students.map((s) => ({ ...s, mobile: digits })))
      return
    }
    if ((data?.pending || 0) > 0) {
      setNotice('Your registration is waiting for approval. Please check back soon.')
      return
    }
    if ((data?.disabled || 0) > 0) {
      setError('Sign-in is currently turned off for this number. Please contact the academy.')
      return
    }
    setError('No approved student found for this number. Register first.')
  }

  return (
    <>
      <form className="login-form" onSubmit={handleLookup}>
        <label htmlFor="student-mobile">Mobile number</label>
        <input
          id="student-mobile"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="e.g. 9876543210"
          required
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          disabled={busy}
        />
        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        {notice && <p className="login-hint">{notice}</p>}
        <button type="submit" className="btn primary login-submit" disabled={busy}>
          {busy ? 'Checking…' : 'Continue'}
        </button>
      </form>

      {choices.length > 0 && (
        <div className="student-pick" role="group" aria-label="Choose student">
          <p className="student-pick-title">Who is learning today?</p>
          <ul className="student-pick-list">
            {choices.map((s) => (
              <li key={s.id}>
                <button type="button" className="student-pick-btn" onClick={() => onSignedIn(s)}>
                  <StudentAvatar name={s.full_name} photoPath={s.photo_path} />
                  <span>{s.full_name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button type="button" className="login-forgot" onClick={onGoRegister}>
        New student? Register here
      </button>
    </>
  )
}

function StudentRegisterForm({ onDone, onGoLogin }) {
  const [fullName, setFullName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [isHafiz, setIsHafiz] = useState(null)
  const [paras, setParas] = useState([])
  const [mobile, setMobile] = useState('')
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const photoPreview = useMemo(() => (photo ? URL.createObjectURL(photo) : ''), [photo])

  function togglePara(n) {
    setParas((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (isHafiz === null) {
      setError('Please tell us if you are a Hafiz.')
      return
    }
    const digits = normalizeMobile(mobile)
    if (digits.length < 10) {
      setError('Enter a valid mobile number.')
      return
    }
    setBusy(true)
    try {
      const photoPath = photo ? await uploadStudentPhoto(photo) : null
      const { error: regError } = await registerStudent({
        fullName,
        dateOfBirth,
        isHafiz,
        completedParas: isHafiz ? [] : paras,
        mobile: digits,
        photoPath,
      })
      if (regError) throw regError
      onDone()
    } catch (err) {
      setError(err?.message || 'Registration failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <form className="login-form register-form" onSubmit={handleSubmit}>
        <label htmlFor="reg-name">Full name</label>
        <input
          id="reg-name"
          autoComplete="name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          disabled={busy}
        />

        <div className="register-row">
          <div>
            <label htmlFor="reg-dob">Date of birth</label>
            <input
              id="reg-dob"
              type="date"
              required
              max={new Date().toISOString().slice(0, 10)}
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              disabled={busy}
            />
          </div>
          <div>
            <label htmlFor="reg-mobile">Mobile number</label>
            <input
              id="reg-mobile"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              disabled={busy}
            />
          </div>
        </div>

        <fieldset className="register-fieldset">
          <legend>Are you a Hafiz?</legend>
          <div className="register-choice">
            <label>
              <input
                type="radio"
                name="hafiz"
                checked={isHafiz === true}
                onChange={() => setIsHafiz(true)}
                disabled={busy}
              />
              Yes
            </label>
            <label>
              <input
                type="radio"
                name="hafiz"
                checked={isHafiz === false}
                onChange={() => setIsHafiz(false)}
                disabled={busy}
              />
              No
            </label>
          </div>
        </fieldset>

        {isHafiz === false && (
          <fieldset className="register-fieldset">
            <legend>Paras you have completed Hifz</legend>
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
              {paras.length ? `${paras.length} para(s) selected` : 'Leave empty if none yet.'}
            </p>
          </fieldset>
        )}

        <div className="register-photo">
          <label htmlFor="reg-photo">Photo (optional)</label>
          <div className="register-photo-row">
            {photoPreview ? (
              <img src={photoPreview} alt="" className="register-photo-preview" />
            ) : (
              <span className="register-photo-preview register-photo-preview--empty" aria-hidden>
                +
              </span>
            )}
            <input
              id="reg-photo"
              type="file"
              accept="image/*"
              onChange={(e) => setPhoto(e.target.files?.[0] || null)}
              disabled={busy}
            />
          </div>
        </div>

        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn primary login-submit" disabled={busy}>
          {busy ? 'Submitting…' : 'Submit registration'}
        </button>
      </form>
      <button type="button" className="login-forgot" onClick={onGoLogin}>
        Already registered? Sign in
      </button>
    </>
  )
}

function StaffLoginForm({ signIn, supabaseConfigured, onSuccess }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resetHint, setResetHint] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setResetHint(false)
    setSubmitting(true)
    const { error: signError } = await signIn(email, password)
    setSubmitting(false)
    if (signError) {
      setError(signError.message || 'Sign in failed. Please check your email and password.')
      return
    }
    onSuccess()
  }

  return (
    <>
      <form className="login-form" onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={!supabaseConfigured || submitting}
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={!supabaseConfigured || submitting}
        />

        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="btn primary login-submit"
          disabled={!supabaseConfigured || submitting}
        >
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <button type="button" className="login-forgot" onClick={() => setResetHint(true)}>
        Forgot Password?
      </button>
      {resetHint && (
        <p className="login-hint">
          Ask your academy administrator to reset your account password.
        </p>
      )}
    </>
  )
}

export default function LoginPage() {
  const { user, loading, signIn, supabaseConfigured } = useAuth()
  const { student, signInStudent } = useStudentSession()
  const navigate = useNavigate()
  const [mode, setMode] = useState('student')
  const [registered, setRegistered] = useState(false)

  if (!loading && (user || student)) {
    return <Navigate to="/" replace />
  }

  function handleStudentSignedIn(row) {
    signInStudent(row)
    navigate('/home', { replace: true })
  }

  return (
    <div className="login-page">
      <div className={`login-card${mode === 'register' ? ' login-card--wide' : ''}`}>
        <img
          src={`${import.meta.env.BASE_URL}aqqa-logo.png`}
          alt="Al Quran Qirat Academy"
          className="login-logo"
        />
        <h1 className="login-brand">{APP_NAME}</h1>
        <p className="login-tagline">{APP_TAGLINE}</p>
        <h2 className="login-portal">{PORTAL_NAME}</h2>
        <p className="login-motto">Listen • Imitate • Practice • Improve</p>

        {!supabaseConfigured && (
          <p className="login-error" role="alert">
            Supabase is not configured. Add VITE_SUPABASE_URL and
            VITE_SUPABASE_PUBLISHABLE_KEY to your environment.
          </p>
        )}

        <div className="login-tabs" role="tablist" aria-label="Sign in options">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'student'}
            className={`login-tab${mode === 'student' ? ' login-tab--on' : ''}`}
            onClick={() => {
              setMode('student')
              setRegistered(false)
            }}
          >
            Student
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`login-tab${mode === 'register' ? ' login-tab--on' : ''}`}
            onClick={() => {
              setMode('register')
              setRegistered(false)
            }}
          >
            Register
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'staff'}
            className={`login-tab${mode === 'staff' ? ' login-tab--on' : ''}`}
            onClick={() => setMode('staff')}
          >
            Admin
          </button>
        </div>

        {mode === 'student' && (
          <StudentLoginForm
            onSignedIn={handleStudentSignedIn}
            onGoRegister={() => setMode('register')}
          />
        )}

        {mode === 'register' && !registered && (
          <StudentRegisterForm
            onDone={() => setRegistered(true)}
            onGoLogin={() => setMode('student')}
          />
        )}

        {mode === 'register' && registered && (
          <div className="register-done" role="status">
            <h3>Registration received</h3>
            <p>
              Thank you! The academy will review your details. Once approved, sign in with your
              mobile number.
            </p>
            <button type="button" className="btn primary login-submit" onClick={() => setMode('student')}>
              Back to sign in
            </button>
          </div>
        )}

        {mode === 'staff' && (
          <StaffLoginForm
            signIn={signIn}
            supabaseConfigured={supabaseConfigured}
            onSuccess={() => navigate('/', { replace: true })}
          />
        )}
      </div>
    </div>
  )
}
