import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Layout/Header'
import MushafBackground, { useMushafBackground } from '../components/Progress/MushafBackground'
import MushafPage from '../components/Progress/MushafPage'
import { useStudentSession } from '../contexts/StudentSessionContext'
import { pageInJuz, paraLabel, surahName } from '../data/mushafPages'
import { getAyahAudioUrl } from '../services/audioService'
import { fetchStudentIssues, markStudentIssue } from '../services/studentPortal'
import { categoryCounts, fetchMushafPage, groupIssuesByDate, hurufKey, ISSUE_TYPES, issueLabel } from '../services/mushaf'
import { fetchAyahWordTimings } from '../services/quranComWordTimings'

const QARI = 'mishary'
const REMOTE_AUDIO = 'https://audio.alquranqiratacademy.com/recitations'

function ayahAudioUrl(surah, ayah) {
  return getAyahAudioUrl(QARI, surah, ayah)
}

function formatDay(iso) {
  if (!iso || iso === 'undated') return 'Undated'
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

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
  const [playing, setPlaying] = useState('')
  const [playNote, setPlayNote] = useState('')
  const audioRef = useRef(null)
  const stopAtRef = useRef(null)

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

  useEffect(() => () => audioRef.current?.pause(), [])

  const visible = useMemo(() => issues.filter((i) => showDone || i.status !== 'corrected'), [issues, showDone])
  const openCount = issues.filter((i) => i.status !== 'corrected').length
  const dateGroups = useMemo(() => groupIssuesByDate(visible), [visible])
  const selected = dateGroups.find(([day]) => day === openDate)?.[1] || []
  const summary = categoryCounts(selected)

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

  function stopPlayback() {
    const audio = audioRef.current
    if (!audio) return
    audio.pause()
    stopAtRef.current = null
    setPlaying('')
  }

  async function playSrc(url, startSec, endSec, key) {
    const audio = audioRef.current
    if (!audio) return
    stopPlayback()
    setPlayNote('')
    setPlaying(key)
    const load = (src) => new Promise((resolve, reject) => {
      audio.src = src
      audio.load()
      audio.addEventListener('loadedmetadata', resolve, { once: true })
      audio.addEventListener('error', () => reject(new Error('audio')), { once: true })
    })
    const start = () => {
      audio.currentTime = startSec || 0
      stopAtRef.current = endSec ?? null
      return audio.play()
    }
    try {
      await load(url)
      await start()
    } catch {
      const remote = url.startsWith('http') ? '' : url.replace(/^.*\/recitations/, REMOTE_AUDIO)
      if (!remote || remote === url) {
        setPlaying('')
        setPlayNote('Could not play this recitation. Check the internet connection.')
        return
      }
      try {
        await load(remote)
        await start()
      } catch {
        setPlaying('')
        setPlayNote('Could not play this recitation. Check the internet connection.')
      }
    }
  }

  function playAyah(issue) {
    playSrc(ayahAudioUrl(issue.surah_no, issue.ayah_no), 0, null, `ayah-${issue.id}`)
  }

  async function playWord(issue) {
    setPlayNote('')
    const timings = await fetchAyahWordTimings(QARI, issue.surah_no, issue.ayah_no)
    const word = timings?.words?.find((w) => w.position === issue.word_pos)
    if (!word) {
      setPlayNote('Word timing is not available, so the full ayah is playing.')
      playAyah(issue)
      return
    }
    playSrc(ayahAudioUrl(issue.surah_no, issue.ayah_no), word.startMs / 1000, word.endMs / 1000, `word-${issue.id}`)
  }

  function onTimeUpdate() {
    const audio = audioRef.current
    if (!audio || stopAtRef.current == null) return
    if (audio.currentTime >= stopAtRef.current) stopPlayback()
  }

  return (
    <section className="guide my-corrections">
      <Header title="My Corrections" subtitle="Huruf and tajweed notes from your mentor" />

      <div className="corr-student-top">
        <Link to="/home" className="admin-back">
          ← Home
        </Link>
        <MushafBackground color={background} onChange={setBackground} />
      </div>

      <audio ref={audioRef} preload="auto" onTimeUpdate={onTimeUpdate} onEnded={() => setPlaying('')} />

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
            <strong>{openCount} to practise</strong>
            <label>
              <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />
              Show corrected
            </label>
          </div>

          {playNote && (
            <p className="live-muted" role="status">
              {playNote}
            </p>
          )}

          {visible.length === 0 ? (
            <p className="live-muted">
              {issues.length ? 'All corrections are marked corrected. Masha Allah.' : 'Your mentor has not marked any corrections yet.'}
            </p>
          ) : (
            <div className="corr-student-layout">
              <aside className="corr-date-rail">
                {dateGroups.map(([day, items]) => (
                  <button
                    key={day}
                    type="button"
                    className={`corr-date-pick${openDate === day ? ' corr-date-pick--on' : ''}`}
                    onClick={() => setOpenDate(day)}
                  >
                    <span>{formatDay(day)}</span>
                    <b>
                      {items.length} {items.length === 1 ? 'mistake' : 'mistakes'}
                    </b>
                  </button>
                ))}
              </aside>

              <div className="corr-student-detail">
                {!openDate ? (
                  <p className="live-muted">Select a date to see the mistakes.</p>
                ) : (
                  <>
                    <div className="corr-cats corr-cats--detail">
                      {ISSUE_TYPES.map((type) =>
                        summary.counts[type.id] ? (
                          <span key={type.id}>
                            {type.label} {summary.counts[type.id]}
                          </span>
                        ) : null,
                      )}
                      {summary.notes ? <span>Note {summary.notes}</span> : null}
                    </div>
                    <ol className="corr-numbered">
                      {selected.map((issue, index) => (
                        <li key={issue.id} className={issue.status === 'corrected' ? 'corr-item--done' : ''}>
                          <span className="corr-num">{index + 1}</span>
                          <button type="button" className="corr-open" onClick={() => setPageNo(issue.page_no)}>
                            <span className="corr-letter" dir="rtl" lang="ar">
                              {issue.letter_text}
                            </span>
                            <span>
                              <b>
                                {surahName(issue.surah_no)} {issue.surah_no}:{issue.ayah_no}
                              </b>
                              <small>
                                {paraLabel(issue.juz_no)} · page {pageInJuz(issue.page_no)}
                              </small>
                              <span className="corr-word" dir="rtl" lang="ar">
                                {issue.word_text}
                              </span>
                              <span className="corr-tags">
                                {(issue.issue_types || []).map((t) => (
                                  <em key={t}>{issueLabel(t)}</em>
                                ))}
                              </span>
                              {issue.note && <span className="corr-note">{issue.note}</span>}
                            </span>
                          </button>
                          <div className="corr-play">
                            <button type="button" className="btn ghost" onClick={() => playAyah(issue)}>
                              {playing === `ayah-${issue.id}` ? 'Playing ayah…' : 'Play ayah'}
                            </button>
                            <button type="button" className="btn ghost" onClick={() => playWord(issue)}>
                              {playing === `word-${issue.id}` ? 'Playing word…' : 'Play word'}
                            </button>
                            <button type="button" className="btn ghost" onClick={() => toggle(issue)}>
                              {issue.status === 'corrected' ? 'Reopen' : 'I practised this'}
                            </button>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
              </div>
            </div>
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
