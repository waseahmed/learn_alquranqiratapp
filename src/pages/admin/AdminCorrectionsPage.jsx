import { useEffect, useMemo, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import Header from '../../components/Layout/Header'
import AdminNav from '../../components/Progress/AdminNav'
import CorrectionDateGroups from '../../components/Progress/CorrectionDateGroups'
import IssueDialog from '../../components/Progress/IssueDialog'
import MushafBackground, { useMushafBackground } from '../../components/Progress/MushafBackground'
import MushafPage from '../../components/Progress/MushafPage'
import { juzPageRange, pageOfJuz, paraLabel, surahName } from '../../data/mushafPages'
import { todayIso } from '../../services/assessment'
import { fetchMushafPage, groupIssuesByDate, hurufKey, issueDate, issueLabel } from '../../services/mushaf'
import {
  adminDeleteIssue,
  adminListIssues,
  adminProgressOverview,
  adminSaveIssue,
  adminSetIssueStatus,
} from '../../services/studentPortal'

export default function AdminCorrectionsPage() {
  const { menuCollapsed, adminStats } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const [students, setStudents] = useState([])
  const [issues, setIssues] = useState([])
  const [page, setPage] = useState(null)
  const [huruf, setHuruf] = useState(null)
  const [saving, setSaving] = useState(false)
  const [loadingPage, setLoadingPage] = useState(false)
  const [error, setError] = useState('')
  const [openDate, setOpenDate] = useState('')
  const [background, setBackground] = useMushafBackground()

  const studentId = params.get('student') || ''
  const juz = Number(params.get('para') || 0)
  const pageInPara = Number(params.get('page') || 0)
  const sessionDate = params.get('date') || todayIso()
  const mushafPage = juz && pageInPara ? pageOfJuz(juz, pageInPara) : null
  const range = juz ? juzPageRange(juz) : null

  useEffect(() => {
    adminProgressOverview().then(({ data, error: e }) => {
      if (e) setError(e.message || 'Could not load students.')
      else setStudents((data || []).filter((s) => s.status === 'approved'))
    })
  }, [])

  useEffect(() => {
    if (!studentId) {
      setIssues([])
      return undefined
    }
    let cancelled = false
    adminListIssues(studentId).then(({ data, error: e }) => {
      if (cancelled) return
      if (e) setError(e.message || 'Could not load corrections. Run the v30 SQL if dates are missing.')
      else setIssues(data)
    })
    return () => {
      cancelled = true
    }
  }, [studentId])

  useEffect(() => {
    if (!mushafPage) {
      setPage(null)
      return undefined
    }
    let cancelled = false
    setLoadingPage(true)
    setError('')
    fetchMushafPage(mushafPage)
      .then((data) => {
        if (!cancelled) setPage(data)
      })
      .catch((e) => {
        if (!cancelled) setError(e.message)
      })
      .finally(() => {
        if (!cancelled) setLoadingPage(false)
      })
    return () => {
      cancelled = true
    }
  }, [mushafPage])

  const issueMap = useMemo(() => {
    const map = new Map()
    for (const issue of issues) {
      if (issue.page_no === mushafPage && issueDate(issue) === sessionDate) {
        map.set(hurufKey(issue.surah_no, issue.ayah_no, issue.word_pos, issue.letter_index), issue)
      }
    }
    return map
  }, [issues, mushafPage, sessionDate])

  const pageIssues = useMemo(
    () => issues.filter((i) => !mushafPage || i.page_no === mushafPage),
    [issues, mushafPage],
  )
  const dateGroups = useMemo(() => groupIssuesByDate(pageIssues), [pageIssues])

  useEffect(() => {
    setOpenDate(sessionDate)
  }, [sessionDate, mushafPage, studentId])

  function update(next) {
    const q = new URLSearchParams(params)
    Object.entries(next).forEach(([k, v]) => {
      if (v) q.set(k, String(v))
      else q.delete(k)
    })
    setParams(q, { replace: true })
    setHuruf(null)
  }

  async function saveIssue({ types, note }) {
    setSaving(true)
    const { data, error: e } = await adminSaveIssue({
      studentId,
      juz,
      page: mushafPage,
      surah: huruf.surah,
      ayah: huruf.ayah,
      wordPos: huruf.wordPos,
      letterIndex: huruf.letterIndex,
      letter: huruf.letter,
      word: huruf.text,
      types,
      note,
      sessionDate,
    })
    setSaving(false)
    if (e) {
      setError(e.message || 'Could not save.')
      return
    }
    setIssues((prev) => [
      ...prev.filter(
        (i) =>
          i.id !== data.id &&
          !(issueDate(i) === sessionDate && hurufKey(i.surah_no, i.ayah_no, i.word_pos, i.letter_index) === huruf.key),
      ),
      data,
    ])
    setHuruf(null)
  }

  async function removeIssue() {
    if (!huruf?.issue) return
    setSaving(true)
    const { error: e } = await adminDeleteIssue(huruf.issue.id)
    setSaving(false)
    if (e) setError(e.message || 'Could not remove.')
    else {
      setIssues((prev) => prev.filter((i) => i.id !== huruf.issue.id))
      setHuruf(null)
    }
  }

  async function toggleStatus(issue) {
    const next = issue.status === 'corrected' ? 'open' : 'corrected'
    const { data, error: e } = await adminSetIssueStatus(issue.id, next)
    if (e) setError(e.message || 'Could not update.')
    else setIssues((prev) => prev.map((i) => (i.id === data.id ? data : i)))
  }

  const student = students.find((s) => s.id === studentId)

  return (
    <section className="guide admin-corrections">
      <Header
        title="Corrections"
        subtitle="15-line Indo-Pak Hafizi mushaf — open a para page and mark the huruf"
        menuCollapsed={menuCollapsed}
      />
      <AdminNav pendingCount={adminStats?.pending || 0} />

      <div className="admin-toolbar corr-toolbar">
        <label className="rp-filter">
          Student
          <select value={studentId} onChange={(e) => update({ student: e.target.value, para: juz || '', page: pageInPara || '' })}>
            <option value="">Select a student…</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </select>
        </label>
        <label className="rp-filter">
          Para
          <select
            value={juz || ''}
            disabled={!studentId}
            onChange={(e) => update({ para: e.target.value, page: e.target.value ? '1' : '' })}
          >
            <option value="">Select para…</option>
            {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {paraLabel(n)}
              </option>
            ))}
          </select>
        </label>
        <label className="rp-filter">
          Page
          <select
            value={pageInPara || ''}
            disabled={!juz}
            onChange={(e) => update({ page: e.target.value })}
          >
            <option value="">Select page…</option>
            {range &&
              Array.from({ length: range.count }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  Page {n}
                </option>
              ))}
          </select>
        </label>
        <label className="rp-filter">
          Date
          <input
            type="date"
            className="admin-date"
            value={sessionDate}
            disabled={!studentId}
            onChange={(e) => e.target.value && update({ date: e.target.value })}
          />
        </label>
        <MushafBackground color={background} onChange={setBackground} />
      </div>

      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}

      {!studentId || !mushafPage ? (
        <p className="live-muted">Select a student, para, page, and date. Click any huruf to record a tajweed issue or a note.</p>
      ) : loadingPage || !page ? (
        <p className="live-muted">Opening the page…</p>
      ) : (
        <div className="corr-layout">
          <MushafPage page={page} issues={issueMap} activeKey={huruf?.key} onHuruf={setHuruf} background={background} />

          <aside className="corr-side">
            <h3>
              {student?.full_name}
              <small>
                {paraLabel(juz)} · page {pageInPara}
              </small>
            </h3>
            {pageIssues.length === 0 ? (
              <p className="live-muted">No corrections on this page yet.</p>
            ) : (
              <CorrectionDateGroups
                groups={dateGroups}
                openDate={openDate}
                onToggle={(day) => {
                  setOpenDate((prev) => (prev === day ? '' : day))
                  if (day !== 'undated') update({ date: day })
                }}
              >
                {(issue) => (
                  <li key={issue.id} className={issue.status === 'corrected' ? 'corr-item--done' : ''}>
                    <button
                      type="button"
                      className="corr-open"
                      onClick={() => {
                        const key = hurufKey(issue.surah_no, issue.ayah_no, issue.word_pos, issue.letter_index)
                        setHuruf({
                          surah: issue.surah_no,
                          ayah: issue.ayah_no,
                          wordPos: issue.word_pos,
                          letterIndex: issue.letter_index,
                          letter: issue.letter_text,
                          text: issue.word_text,
                          key,
                          issue,
                        })
                      }}
                    >
                      <span className="corr-letter" dir="rtl" lang="ar">
                        {issue.letter_text}
                      </span>
                      <span>
                        <b>
                          {surahName(issue.surah_no)} {issue.surah_no}:{issue.ayah_no}
                        </b>
                        <small>
                          {(issue.issue_types || []).map(issueLabel).join(', ') || 'Note'}
                          {issue.note ? ` — ${issue.note}` : ''}
                        </small>
                      </span>
                    </button>
                    <button type="button" className="btn ghost corr-status" onClick={() => toggleStatus(issue)}>
                      {issue.status === 'corrected' ? 'Reopen' : 'Corrected'}
                    </button>
                  </li>
                )}
              </CorrectionDateGroups>
            )}
          </aside>
        </div>
      )}

      <IssueDialog
        huruf={huruf}
        saving={saving}
        onClose={() => setHuruf(null)}
        onSave={saveIssue}
        onDelete={removeIssue}
      />
    </section>
  )
}
