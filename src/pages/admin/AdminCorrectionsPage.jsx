import { useEffect, useMemo, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import Header from '../../components/Layout/Header'
import AdminNav from '../../components/Progress/AdminNav'
import CorrectionDateGroups from '../../components/Progress/CorrectionDateGroups'
import IssueDialog from '../../components/Progress/IssueDialog'
import MushafBackground, { useMushafBackground } from '../../components/Progress/MushafBackground'
import MushafPage from '../../components/Progress/MushafPage'
import { MUSHAF_PAGES, juzOfPage, juzPageRange, pageInJuz, pageOfJuz, paraLabel, surahName } from '../../data/mushafPages'
import { todayIso } from '../../services/assessment'
import { issueStatus, issueSummary, statusLabel } from '../../services/assessmentIssues'
import { fetchMushafPage, groupIssuesByDate, hurufKey, issueDate } from '../../services/mushaf'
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
  const [saveError, setSaveError] = useState('')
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
        map.set(`${issue.id}`, issue)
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

  function turnPage(step) {
    const next = mushafPage + step
    if (!mushafPage || next < 1 || next > MUSHAF_PAGES) return
    update({ para: juzOfPage(next), page: pageInJuz(next) })
  }

  async function saveIssue(draft) {
    if (saving) return
    setSaveError('')
    setSaving(true)
    const scope = draft.scope || 'harf'
    const { data, error: e } = await adminSaveIssue({
      studentId,
      juz,
      page: mushafPage,
      surah: scope === 'session' ? huruf.surah || page?.surahs?.[0] || 0 : huruf.surah,
      ayah: scope === 'session' ? 0 : huruf.ayah,
      wordPos: scope === 'ayah' || scope === 'session' ? 0 : huruf.wordPos,
      letterIndex: scope === 'harf' ? huruf.letterIndex : -1,
      letter: huruf.letter || '',
      word: huruf.text || '',
      types: draft.types,
      issues: draft.issues,
      note: draft.note,
      sessionDate,
      assessmentType: draft.assessmentType,
      scope,
      letterEnd: draft.letterEnd,
      wordEnd: draft.wordEnd,
      originalText: huruf.text || '',
    })
    setSaving(false)
    if (e) {
      setSaveError(e.message || 'Could not save. Run the v31 SQL if the new assessment fields are missing.')
      return
    }
    setIssues((prev) => [...prev.filter((i) => i.id !== data.id), data])
    setHuruf(null)
  }

  async function removeIssue() {
    if (!huruf?.issue) return
    setSaving(true)
    const { error: e } = await adminDeleteIssue(huruf.issue.id)
    setSaving(false)
    if (e) setSaveError(e.message || 'Could not remove.')
    else {
      setIssues((prev) => prev.filter((i) => i.id !== huruf.issue.id))
      setHuruf(null)
    }
  }

  async function setStatus(issue, status) {
    const { data, error: e } = await adminSetIssueStatus(issue.id, status)
    if (e) setError(e.message || 'Could not update.')
    else setIssues((prev) => prev.map((i) => (i.id === data.id ? data : i)))
  }

  function openIssue(issue) {
    const word = page?.lines.flatMap((line) => line.words).find(
      (item) => !item.isEnd && item.surah === issue.surah_no && item.ayah === issue.ayah_no && item.wordPos === issue.word_pos,
    )
    setHuruf({
      surah: issue.surah_no,
      ayah: issue.ayah_no,
      wordPos: issue.word_pos,
      letterIndex: issue.letter_index,
      letter: issue.letter_text,
      text: issue.word_text,
      ranges: word?.ranges || [],
      key: hurufKey(issue.surah_no, issue.ayah_no, issue.word_pos, Math.max(0, issue.letter_index)),
      issue,
    })
  }

  function pickLetter(index) {
    setHuruf((prev) => {
      const range = prev?.ranges?.[index]
      if (!range) return prev
      const issue = [...issueMap.values()].find(
        (item) =>
          (item.scope || 'harf') === 'harf' &&
          item.surah_no === prev.surah &&
          item.ayah_no === prev.ayah &&
          item.word_pos === prev.wordPos &&
          item.letter_index === index,
      )
      return {
        ...prev,
        letter: range.letter,
        letterIndex: index,
        key: hurufKey(prev.surah, prev.ayah, prev.wordPos, index),
        issue,
      }
    })
  }

  function openHuruf(next) {
    setSaveError('')
    setHuruf(next)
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

      {studentId && mushafPage && (
        <div className="corr-pager" role="group" aria-label="Turn mushaf page">
          <button type="button" className="btn ghost" disabled={mushafPage <= 1} onClick={() => turnPage(-1)}>
            ‹ Previous page
          </button>
          <span aria-live="polite">
            Para {juz} · Page {pageInPara} of {range?.count}
          </span>
          <button type="button" className="btn ghost" disabled={mushafPage >= MUSHAF_PAGES} onClick={() => turnPage(1)}>
            Next page ›
          </button>
        </div>
      )}

      {!studentId || !mushafPage ? (
        <p className="live-muted">Select a student, para, page, and date. Tap any Harf to record a tajweed or recitation issue.</p>
      ) : loadingPage || !page ? (
        <p className="live-muted">Opening the page…</p>
      ) : (
        <div className="corr-layout">
          <MushafPage page={page} issues={issueMap} activeKey={huruf?.key} onHuruf={openHuruf} background={background} />

          <aside className="corr-side">
            <h3>
              {student?.full_name}
              <small>
                {paraLabel(juz)} · page {pageInPara}
              </small>
            </h3>
            <button
              type="button"
              className="btn ghost corr-session-btn"
              onClick={() =>
                openHuruf({
                  surah: page?.surahs?.[0] || 0,
                  ayah: 0,
                  wordPos: 0,
                  letterIndex: -1,
                  letter: '',
                  text: '',
                  ranges: [],
                  key: 'session',
                })
              }
            >
              Mark session issue
            </button>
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
                  <li key={issue.id} className={issueStatus(issue) !== 'pending' ? 'corr-item--done' : ''}>
                    <button
                      type="button"
                      className="corr-open"
                      onClick={() => {
                        setSaveError('')
                        openIssue(issue)
                      }}
                    >
                      <span className="corr-letter" dir="rtl" lang="ar">
                        {issue.letter_text}
                      </span>
                      <span>
                        <b>
                          {issue.scope === 'session' ? 'Session' : `${surahName(issue.surah_no)} ${issue.surah_no}:${issue.ayah_no}`}
                        </b>
                        <small>
                          {issueSummary(issue)}
                          {issue.note ? ` — ${issue.note}` : ''}
                          {` · ${statusLabel(issue)}`}
                        </small>
                      </span>
                    </button>
                    {issueStatus(issue) === 'practised' ? (
                      <button type="button" className="btn ghost corr-status" onClick={() => setStatus(issue, 'verified')}>
                        Verify
                      </button>
                    ) : issueStatus(issue) === 'verified' ? (
                      <button type="button" className="btn ghost corr-status" onClick={() => setStatus(issue, 'pending')}>
                        Reopen
                      </button>
                    ) : null}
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
        saveError={saveError}
        onPickLetter={pickLetter}
        onClose={() => setHuruf(null)}
        onSave={saveIssue}
        onDelete={removeIssue}
      />
    </section>
  )
}
