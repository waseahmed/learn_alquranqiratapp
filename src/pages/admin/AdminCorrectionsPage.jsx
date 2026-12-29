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
import { issueStatus, issueSummary, issueTarget, statusLabel } from '../../services/assessmentIssues'
import { fetchMushafPage, groupIssuesByDate, hurufKey, issueDate } from '../../services/mushaf'
import { assignmentPages } from '../../services/planAssignment'
import {
  adminDeleteIssue,
  adminListIssues,
  adminProgressOverview,
  adminSaveIssue,
  adminSessionsOn,
  adminSetIssueStatus,
  studentPhotoUrl,
} from '../../services/studentPortal'

function StudentAvatar({ student }) {
  const photo = studentPhotoUrl(student?.photo_path)
  return photo ? (
    <img className="corr-avatar" src={photo} alt="" />
  ) : (
    <span className="corr-avatar" aria-hidden="true">
      {(student?.full_name || '?').trim().slice(0, 1).toUpperCase()}
    </span>
  )
}

export default function AdminCorrectionsPage() {
  const { menuCollapsed, adminStats } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const [students, setStudents] = useState([])
  const [loadingStudents, setLoadingStudents] = useState(true)
  const [dayPlan, setDayPlan] = useState({ date: '', sessions: [], error: '' })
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
      setLoadingStudents(false)
      if (e) setError(e.message || 'Could not load students.')
      else {
        setStudents(
          (data || [])
            .filter((s) => s.status === 'approved')
            .sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '', undefined, { sensitivity: 'base' })),
        )
      }
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    adminSessionsOn(sessionDate).then(({ data, error: e }) => {
      if (cancelled) return
      setDayPlan({ date: sessionDate, sessions: data, error: e ? e.message || 'Could not load the plan.' : '' })
    })
    return () => {
      cancelled = true
    }
  }, [sessionDate])

  const planReady = dayPlan.date === sessionDate
  const planByStudent = useMemo(() => {
    const map = new Map()
    if (!planReady) return map
    for (const session of dayPlan.sessions) {
      if (!map.has(session.student_id)) map.set(session.student_id, [])
      map.get(session.student_id).push(session)
    }
    return map
  }, [dayPlan, planReady])
  const assignments = planByStudent.get(studentId) || []

  // Open the first assigned page when a student or date is chosen.
  useEffect(() => {
    if (!studentId || juz || !planReady) return
    const first = (planByStudent.get(studentId) || []).flatMap(assignmentPages)[0]
    if (!first) return
    const q = new URLSearchParams(params)
    q.set('para', String(first.para))
    q.set('page', String(first.page))
    setParams(q, { replace: true })
  }, [studentId, juz, planReady, planByStudent, params, setParams])

  useEffect(() => {
    setIssues([])
    if (!studentId) return undefined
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

  function update(next, { push = false } = {}) {
    const q = new URLSearchParams(params)
    Object.entries(next).forEach(([k, v]) => {
      if (v) q.set(k, String(v))
      else q.delete(k)
    })
    setParams(q, { replace: !push })
    setHuruf(null)
  }

  function openStudent(id, options) {
    update({ student: id, para: '', page: '', date: sessionDate }, options)
  }

  function changeDate(date) {
    if (date) update({ date, para: '', page: '' })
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
    const wordLetterIndex = huruf.issue?.scope === 'word' ? huruf.issue.letter_index : -1
    const { data, error: e } = await adminSaveIssue({
      studentId,
      juz,
      page: mushafPage,
      surah: scope === 'session' ? huruf.surah || page?.surahs?.[0] || 0 : huruf.surah,
      ayah: scope === 'session' ? 0 : huruf.ayah,
      wordPos: scope === 'ayah' || scope === 'session' ? 0 : huruf.wordPos,
      letterIndex: scope === 'harf' ? huruf.letterIndex : scope === 'word' ? wordLetterIndex : -1,
      letter: scope === 'word' ? huruf.ranges?.[Math.max(0, wordLetterIndex)]?.letter || huruf.letter || '' : huruf.letter || '',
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
    const isWord = issue.scope === 'word'
    setHuruf({
      surah: issue.surah_no,
      ayah: issue.ayah_no,
      wordPos: issue.word_pos,
      letterIndex: isWord ? Math.max(0, issue.letter_index) : issue.letter_index,
      wholeWord: isWord,
      letter: issue.letter_text,
      text: issue.word_text,
      ranges: word?.ranges || [],
      key: isWord
        ? `word:${issue.surah_no}:${issue.ayah_no}:${issue.word_pos}`
        : hurufKey(issue.surah_no, issue.ayah_no, issue.word_pos, Math.max(0, issue.letter_index)),
      issue,
    })
  }

  function pickLetter(index) {
    setSaveError('')
    setHuruf((prev) => {
      if (index == null) {
        const saved = prev?.saved || []
        const issue = saved.find((item) => item.scope === 'word') || null
        const letterIndex = issue ? Math.max(0, issue.letter_index) : 0
        return {
          ...prev,
          letter: issue?.letter_text || prev.ranges[0]?.letter || prev.letter,
          letterIndex,
          key: `word:${prev.surah}:${prev.ayah}:${prev.wordPos}`,
          wholeWord: true,
          issue,
        }
      }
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
        wholeWord: false,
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

  const studentIndex = students.findIndex((s) => s.id === studentId)
  const student = students[studentIndex]
  const prevStudent = studentIndex > 0 ? students[studentIndex - 1] : null
  const nextStudent = studentIndex >= 0 ? students[studentIndex + 1] : null
  const dateInput = (
    <label className="rp-filter corr-date">
      Date
      <input type="date" className="admin-date" value={sessionDate} onChange={(e) => changeDate(e.target.value)} />
    </label>
  )

  return (
    <section className="guide admin-corrections">
      <Header
        title="Corrections"
        subtitle="15-line Indo-Pak Hafizi mushaf — open a para page and mark the word"
        menuCollapsed={menuCollapsed}
      />
      <AdminNav pendingCount={adminStats?.pending || 0} />

      {!studentId ? (
        <>
          <div className="corr-roster-head">
            <h2>Students</h2>
            {dateInput}
          </div>
          {loadingStudents ? (
            <p className="live-muted">Loading students…</p>
          ) : students.length === 0 ? (
            <p className="live-muted">No approved students yet.</p>
          ) : (
            <ul className="corr-roster">
              {students.map((s) => {
                const planned = planByStudent.get(s.id) || []
                return (
                  <li key={s.id}>
                    <button type="button" className="corr-student-card" onClick={() => openStudent(s.id, { push: true })}>
                      <StudentAvatar student={s} />
                      <span>
                        <b>{s.full_name}</b>
                        <small>
                          {!planReady ? (
                            'Loading plan…'
                          ) : planned.length ? (
                            <>
                              {planned[0].assigned_para}
                              {planned[0].safha_range && (
                                <>
                                  {' · '}
                                  <span className="corr-nowrap">Saffa {planned[0].safha_range}</span>
                                </>
                              )}
                              {planned.length > 1 && <span className="corr-nowrap"> +{planned.length - 1} more</span>}
                            </>
                          ) : (
                            'Nothing assigned'
                          )}
                        </small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      ) : (
        <>
          <div className="corr-student-bar">
            <button type="button" className="btn ghost" onClick={() => openStudent('')}>
              ← All students
            </button>
            <div className="corr-student-name">
              <StudentAvatar student={student} />
              <span>
                <b>{student?.full_name || 'Student'}</b>
                {studentIndex >= 0 && (
                  <small>
                    Student {studentIndex + 1} of {students.length}
                  </small>
                )}
              </span>
            </div>
            {dateInput}
            <div className="corr-student-step">
              <button type="button" className="btn ghost" disabled={!prevStudent} onClick={() => openStudent(prevStudent.id)}>
                ‹ {prevStudent?.full_name || 'Previous'}
              </button>
              <button type="button" className="btn primary" disabled={!nextStudent} onClick={() => openStudent(nextStudent.id)}>
                {nextStudent ? `Next: ${nextStudent.full_name}` : 'Next'} ›
              </button>
            </div>
          </div>

          <div className="corr-plan" aria-live="polite">
            <h3>Assigned for this day</h3>
            {!planReady ? (
              <p className="live-muted">Loading the plan…</p>
            ) : dayPlan.error ? (
              <p className="login-error">{dayPlan.error}</p>
            ) : assignments.length === 0 ? (
              <p className="live-muted">Nothing is assigned to {student?.full_name || 'this student'} on this date.</p>
            ) : (
              assignments.map((session) => {
                const pages = assignmentPages(session)
                const multiPara = new Set(pages.map((p) => p.para)).size > 1
                return (
                  <div key={session.id} className="corr-plan-item">
                    <div className="corr-plan-facts">
                      <b>{session.assigned_para || 'Para not set'}</b>
                      {session.safha_range && <span>Saffa {session.safha_range}</span>}
                      {session.rakah_range && <span>Rak&apos;ahs {session.rakah_range}</span>}
                      {session.taraweeh_session && <span>{session.taraweeh_session}</span>}
                    </div>
                    {pages.length > 0 && (
                      <div className="corr-plan-pages" role="group" aria-label="Assigned pages">
                        {pages.map((p) => {
                          const on = p.para === juz && p.page === pageInPara
                          return (
                            <button
                              key={`${p.para}-${p.page}`}
                              type="button"
                              className={`corr-plan-page${on ? ' corr-plan-page--on' : ''}`}
                              aria-pressed={on}
                              onClick={() => update({ para: p.para, page: p.page })}
                            >
                              {multiPara ? `${p.para}:${p.page}` : p.page}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>

          <div className="admin-toolbar corr-toolbar">
            <label className="rp-filter">
              Para
              <select
                value={juz || ''}
                onChange={(e) => update({ para: e.target.value, page: e.target.value ? '1' : '' })}
              >
                {!juz && <option value="">Select para…</option>}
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
            <MushafBackground color={background} onChange={setBackground} />
          </div>
        </>
      )}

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

      {!studentId ? null : !mushafPage ? (
        <p className="live-muted">Select a para and page. Tap any word to record a tajweed or recitation issue.</p>
      ) : loadingPage || !page ? (
        <p className="live-muted">Opening the page…</p>
      ) : (
        <div className="corr-layout">
          <MushafPage
            page={page}
            issues={issueMap}
            activeKey={huruf?.key}
            onHuruf={openHuruf}
            background={background}
            wholeWord
            hint="Tap a word on the page to mark a tajweed or recitation issue."
          />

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
                      <span className={`corr-letter${issue.scope === 'word' ? ' corr-letter--word' : ''}`} dir="rtl" lang="ar">
                        {issueTarget(issue)}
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
