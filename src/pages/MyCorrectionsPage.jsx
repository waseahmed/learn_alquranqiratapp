import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Layout/Header'
import CorrectionDateGroups from '../components/Progress/CorrectionDateGroups'
import MushafBackground, { useMushafBackground } from '../components/Progress/MushafBackground'
import MushafPage from '../components/Progress/MushafPage'
import { useStudentSession } from '../contexts/StudentSessionContext'
import { pageInJuz, paraLabel, surahName } from '../data/mushafPages'
import { fetchStudentIssues, markStudentIssue } from '../services/studentPortal'
import { fetchMushafPage, groupIssuesByDate, hurufKey, issueDate, issueLabel } from '../services/mushaf'

export default function MyCorrectionsPage() {
  const { student } = useStudentSession()
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pageNo, setPageNo] = useState(null)
  const [page, setPage] = useState(null)
  const [showDone, setShowDone] = useState(false)
  const [openDate, setOpenDate] = useState('')
  const [background, setBackground] = useMushafBackground()
  const openedDate = useRef(false)

  useEffect(() => {
    if (!student?.id) {
      setLoading(false)
      return undefined
    }
    let cancelled = false
    fetchStudentIssues(student.id, student.mobile).then(({ data, error: e }) => {
      if (cancelled) return
      setLoading(false)
      if (e) setError(e.message || 'Could not load your corrections.')
      else setIssues(data)
    })
    return () => {
      cancelled = true
    }
  }, [student?.id, student?.mobile])

  useEffect(() => {
    if (!pageNo) {
      setPage(null)
      return undefined
    }
    let cancelled = false
    fetchMushafPage(pageNo)
      .then((data) => {
        if (!cancelled) setPage(data)
      })
      .catch((e) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [pageNo])

  const visible = useMemo(() => issues.filter((i) => showDone || i.status !== 'corrected'), [issues, showDone])
  const openCount = issues.filter((i) => i.status !== 'corrected').length
  const dateGroups = useMemo(() => groupIssuesByDate(visible), [visible])

  useEffect(() => {
    if (!openedDate.current && dateGroups[0]) {
      openedDate.current = true
      setOpenDate(dateGroups[0][0])
    }
  }, [dateGroups])

  const issueMap = useMemo(() => {
    const map = new Map()
    for (const issue of issues) {
      if (issue.page_no === pageNo) {
        const key = hurufKey(issue.surah_no, issue.ayah_no, issue.word_pos, issue.letter_index)
        const prev = map.get(key)
        if (!prev || (prev.status === 'corrected' && issue.status !== 'corrected')) map.set(key, issue)
      }
    }
    return map
  }, [issues, pageNo])

  async function toggle(issue) {
    const { data, error: e } = await markStudentIssue(student.id, student.mobile, issue.id, issue.status !== 'corrected')
    if (e) setError(e.message || 'Could not update.')
    else setIssues((prev) => prev.map((i) => (i.id === data.id ? data : i)))
  }

  return (
    <section className="guide my-corrections">
      <Header title="My Corrections" subtitle="Huruf and tajweed notes from your mentor" />

      <Link to="/home" className="admin-back">
        ← Home
      </Link>

      {!student ? (
        <p className="live-muted">Corrections are shown for students who sign in with their mobile number.</p>
      ) : loading ? (
        <p className="live-muted">Loading your corrections…</p>
      ) : error ? (
        <p className="login-error" role="alert">
          {error}
        </p>
      ) : (
        <>
          <div className="corr-student-bar">
            <strong>
              {openCount} to practise
            </strong>
            <label>
              <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />
              Show corrected
            </label>
          </div>
          <MushafBackground color={background} onChange={setBackground} />

          {visible.length === 0 ? (
            <p className="live-muted">
              {issues.length ? 'All corrections are marked corrected. Masha Allah.' : 'Your mentor has not marked any corrections yet.'}
            </p>
          ) : (
            <CorrectionDateGroups
              groups={dateGroups}
              openDate={openDate}
              onToggle={(day) => setOpenDate((prev) => (prev === day ? '' : day))}
            >
              {(issue) => (
                <li key={issue.id} className={issue.status === 'corrected' ? 'corr-item--done' : ''}>
                  <button type="button" className="corr-open" onClick={() => setPageNo(issue.page_no)}>
                    <span className="corr-letter" dir="rtl" lang="ar">
                      {issue.letter_text}
                    </span>
                    <span>
                      <b>
                        {surahName(issue.surah_no)} {issue.surah_no}:{issue.ayah_no}
                      </b>
                      <small>
                        {paraLabel(issue.juz_no)} · page {pageInJuz(issue.page_no)} · {issueDate(issue)}
                      </small>
                      <span className="corr-tags">
                        {(issue.issue_types || []).map((t) => (
                          <em key={t}>{issueLabel(t)}</em>
                        ))}
                      </span>
                      {issue.note && <span className="corr-note">{issue.note}</span>}
                    </span>
                  </button>
                  <button type="button" className="btn ghost" onClick={() => toggle(issue)}>
                    {issue.status === 'corrected' ? 'Reopen' : 'I practised this'}
                  </button>
                </li>
              )}
            </CorrectionDateGroups>
          )}

          {pageNo && (
            <div className="corr-preview">
              <div className="corr-preview-head">
                <h3>Para page</h3>
                <button type="button" className="btn ghost" onClick={() => setPageNo(null)}>
                  Close page
                </button>
              </div>
              {page ? <MushafPage page={page} issues={issueMap} background={background} /> : <p className="live-muted">Opening the page…</p>}
            </div>
          )}
        </>
      )}
    </section>
  )
}
