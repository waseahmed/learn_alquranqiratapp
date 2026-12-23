import { useRef, useState } from 'react'
import { Navigate, useOutletContext } from 'react-router-dom'
import Header from '../../components/Layout/Header'
import AdminNav from '../../components/Progress/AdminNav'
import { useAuth } from '../../contexts/AuthContext'
import {
  downloadPlanTemplate,
  downloadStudentsTemplate,
  parsePlanFile,
  parseStudentsFile,
} from '../../services/portalExcel'
import {
  adminExportPlan,
  adminImportPlan,
  adminImportStudents,
  adminListStudents,
} from '../../services/studentPortal'

function ErrorList({ errors }) {
  if (!errors?.length) return null
  return (
    <ul className="import-errors">
      {errors.slice(0, 50).map((e, i) => (
        <li key={`${e.row}-${i}`}>
          Row {e.row ?? '?'}: {e.message}
        </li>
      ))}
      {errors.length > 50 && <li>…and {errors.length - 50} more</li>}
    </ul>
  )
}

function ImportCard({ title, description, onDownload, downloadLabel, parse, submit, extra, resultText }) {
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [parsed, setParsed] = useState(null)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [serverErrors, setServerErrors] = useState([])

  async function handleDownload() {
    setBusy('download')
    setError('')
    try {
      await onDownload()
    } catch (err) {
      setError(err.message || 'Could not build the template.')
    }
    setBusy('')
  }

  async function handleFile(e) {
    const f = e.target.files?.[0]
    setFile(f || null)
    setParsed(null)
    setMessage('')
    setError('')
    setServerErrors([])
    if (!f) return
    setBusy('parse')
    try {
      setParsed(await parse(f))
    } catch (err) {
      setError(err.message || 'Could not read that file.')
    }
    setBusy('')
  }

  async function handleImport() {
    if (!parsed?.rows.length) return
    setBusy('import')
    setError('')
    const { data, error: importError } = await submit(parsed.rows)
    setBusy('')
    if (importError) {
      setError(importError.message || 'Import failed.')
      return
    }
    setMessage(resultText(data))
    setServerErrors(data?.errors || [])
    setParsed(null)
    setFile(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="import-card">
      <h3>{title}</h3>
      <p className="import-desc">{description}</p>

      <div className="import-step">
        <span className="import-step-no">1</span>
        <button type="button" className="btn ghost" onClick={handleDownload} disabled={busy === 'download'}>
          {busy === 'download' ? 'Preparing…' : downloadLabel}
        </button>
      </div>

      <div className="import-step">
        <span className="import-step-no">2</span>
        <label className="btn ghost import-file-btn">
          {file ? file.name : 'Choose filled Excel file'}
          <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} hidden />
        </label>
      </div>

      {extra}

      {busy === 'parse' && <p className="live-muted">Reading file…</p>}
      {parsed && (
        <div className="import-preview">
          <p>
            <strong>{parsed.rows.length}</strong> row(s) ready to import
            {parsed.errors.length ? `, ${parsed.errors.length} row(s) with problems (skipped)` : ''}.
          </p>
          <ErrorList errors={parsed.errors} />
        </div>
      )}

      <div className="import-step">
        <span className="import-step-no">3</span>
        <button
          type="button"
          className="btn primary"
          onClick={handleImport}
          disabled={!parsed?.rows.length || busy === 'import'}
        >
          {busy === 'import' ? 'Importing…' : 'Import'}
        </button>
      </div>

      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
      {message && <p className="import-success">{message}</p>}
      <ErrorList errors={serverErrors} />
    </div>
  )
}

export default function AdminImportPage() {
  const { onMenuToggle, menuCollapsed } = useOutletContext()
  const { role, loading } = useAuth()
  const [replacePlan, setReplacePlan] = useState(false)

  async function studentsOrThrow() {
    const { data, error } = await adminListStudents()
    if (error) throw error
    return data
  }

  if (loading) return null
  if (role !== 'admin') return <Navigate to="/practice" replace />

  return (
    <section className="guide admin-import">
      <Header
        title="Import & templates"
        subtitle="Bulk add students and upload every student's Taraweeh plan"
        onMenuToggle={onMenuToggle}
        menuCollapsed={menuCollapsed}
      />
      <AdminNav />

      <div className="import-grid">
        <ImportCard
          title="Students"
          description="The template lists every current student. Edit rows to update them, or add rows (Student ID blank) for new students. Imported students are approved unless you set another status. Duplicates (same name, mobile and date of birth) are skipped."
          downloadLabel="Download students template"
          onDownload={async () => downloadStudentsTemplate(await studentsOrThrow())}
          parse={parseStudentsFile}
          submit={adminImportStudents}
          resultText={(d) =>
            `Done: ${d?.inserted ?? 0} added, ${d?.updated ?? 0} updated` +
            `${d?.skipped ? `, ${d.skipped} duplicate(s) skipped` : ''}` +
            `${(d?.errors?.length || 0) - (d?.skipped || 0) > 0 ? `, ${(d.errors.length) - (d.skipped || 0)} failed` : ''}.`
          }
        />

        <ImportCard
          title="Taraweeh plan"
          description="One row per student per session: date, Taraweeh session, assigned para, safha and rak'ahs. The template already contains every student and any plan uploaded before, so you can fill it for all students and upload once."
          downloadLabel="Download plan template"
          onDownload={async () => {
            const [students, plan] = await Promise.all([studentsOrThrow(), adminExportPlan()])
            if (plan.error) throw plan.error
            await downloadPlanTemplate(students, plan.data)
          }}
          parse={parsePlanFile}
          submit={(rows) => adminImportPlan(rows, replacePlan)}
          resultText={(d) =>
            `Done: ${d?.upserted ?? 0} session(s) saved${d?.errors?.length ? `, ${d.errors.length} failed` : ''}.`
          }
          extra={
            <label className="import-replace">
              <input
                type="checkbox"
                checked={replacePlan}
                onChange={(e) => setReplacePlan(e.target.checked)}
              />
              Replace each student&apos;s un-scored sessions in that round (scored sessions are kept)
            </label>
          }
        />
      </div>
    </section>
  )
}
