import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Layout/Header'
import MushafBackground, { useMushafBackground } from '../components/Progress/MushafBackground'
import MushafPage from '../components/Progress/MushafPage'
import { useStudentSession } from '../contexts/StudentSessionContext'
import { pageInJuz, paraLabel, surahName } from '../data/mushafPages'
import { getAyahAudioUrl } from '../services/audioService'
import { fetchStudentIssues, markStudentIssue } from '../services/studentPortal'
import { categoryLabel } from '../data/assessmentCatalog'
import { categoryCounts, issueEntries, issueStatus, issueTarget, statusLabel } from '../services/assessmentIssues'
import { fetchMushafPage, groupIssuesByDate, hurufKey } from '../services/mushaf'
import { activeWordIndexFromTimings, fetchAyahWordTimings } from '../services/quranComWordTimings'

const QARI = 'mishary'
const REMOTE_AUDIO = 'https://audio.alquranqiratacademy.com/recitations'

function ayahAudioUrl(surah, ayah) {
  return getAyahAudioUrl(QARI, surah, ayah)
}

function keepInView(el) {
  const box = el?.parentElement
  if (!box) return
  const top = el.offsetTop
  if (top < box.scrollTop || top + el.offsetHeight > box.scrollTop + box.clientHeight) {
    box.scrollTop = Math.max(0, top - 4)
  }
}

function revealTab(track, tab) {
  if (!track || !tab) return
  const left = tab.offsetLeft
  if (left < track.scrollLeft) track.scrollLeft = left
  else if (left + tab.offsetWidth > track.scrollLeft + track.clientWidth) {
    track.scrollLeft = left + tab.offsetWidth - track.clientWidth
  }
}

function surahTabKey(issue) {
  return issue.scope === 'session' || !issue.surah_no ? 'session' : String(issue.surah_no)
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
  const [surahTab, setSurahTab] = useState({ day: '', key: '' })
  const [background, setBackground] = useMushafBackground()
  const [playing, setPlaying] = useState('')
  const [paused, setPaused] = useState(false)
  const [spokenPos, setSpokenPos] = useState(null)
  const [playNote, setPlayNote] = useState('')
  const [activeId, setActiveId] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [surahFilter, setSurahFilter] = useState('')
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const audioRef = useRef(null)
  const stopAtRef = useRef(null)
  const clipStartRef = useRef(0)
  const playGenRef = useRef(0)
  const pausedRef = useRef(false)
  const tabsRef = useRef(null)
  const surahTabsRef = useRef(null)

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


  const visible = useMemo(
    () =>
      issues.filter((issue) => {
        if (!showDone && issueStatus(issue) !== 'pending') return false
        if (surahFilter && String(issue.surah_no) !== surahFilter) return false
        if (categoryFilter && !issueEntries(issue).some((entry) => entry.category === categoryFilter)) return false
        return true
      }),
    [issues, showDone, surahFilter, categoryFilter],
  )
  const dateGroups = useMemo(() => groupIssuesByDate(visible), [visible])
  const selected = useMemo(() => dateGroups.find(([day]) => day === openDate)?.[1] || [], [dateGroups, openDate])
  const surahGroups = useMemo(() => {
    const map = new Map()
    for (const issue of selected) {
      const key = surahTabKey(issue)
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(issue)
    }
    return [...map.entries()].sort(([a], [b]) => (a === 'session') - (b === 'session') || Number(a) - Number(b))
  }, [selected])
  const openSurah =
    (surahTab.day === openDate && surahGroups.some(([key]) => key === surahTab.key) && surahTab.key) ||
    surahGroups[0]?.[0] ||
    ''
  const shown = surahGroups.find(([key]) => key === openSurah)?.[1] || []
  const summary = categoryCounts(shown)
  const activeIssue = shown.find((issue) => issue.id === activeId) || shown[0] || null

  useEffect(() => {
    stopPlayback()
  }, [openDate, openSurah])

  useEffect(() => {
    if (!dateGroups.length) {
      setOpenDate('')
      return
    }
    if (!dateGroups.some(([day]) => day === openDate)) setOpenDate(dateGroups[0][0])
  }, [dateGroups, openDate])

  useEffect(() => {
    if (!activeIssue) {
      setPageNo(null)
      return
    }
    setActiveId(activeIssue.id)
    setPageNo(activeIssue.page_no)
  }, [openDate, activeIssue?.id, activeIssue?.page_no])

  useEffect(() => {
    const track = tabsRef.current
    if (!track) return undefined
    const update = () => {
      setCanScrollLeft(track.scrollLeft > 4)
      setCanScrollRight(track.scrollLeft + track.clientWidth < track.scrollWidth - 4)
    }
    update()
    track.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    const observer = new ResizeObserver(update)
    observer.observe(track)
    return () => {
      track.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      observer.disconnect()
    }
  }, [dateGroups])

  useEffect(() => {
    revealTab(tabsRef.current, tabsRef.current?.querySelector(`[data-day="${openDate}"]`))
  }, [openDate])

  useEffect(() => {
    revealTab(surahTabsRef.current, surahTabsRef.current?.querySelector('.corr-surah-tab--on'))
  }, [openDate, openSurah])

  const issueMap = useMemo(() => {
    const map = new Map()
    for (const issue of selected) {
      if (issue.page_no === pageNo) map.set(issue.id, issue)
    }
    return map
  }, [selected, pageNo])

  const surahOptions = useMemo(
    () => [...new Set(issues.map((issue) => issue.surah_no).filter((n) => n > 0))].sort((a, b) => a - b),
    [issues],
  )
  const categoryOptions = useMemo(() => {
    const ids = new Set()
    for (const issue of issues) for (const entry of issueEntries(issue)) ids.add(entry.category)
    return [...ids]
  }, [issues])

  const activeKey = activeIssue
    ? hurufKey(activeIssue.surah_no, activeIssue.ayah_no, activeIssue.word_pos, activeIssue.letter_index)
    : null

  const playingKind = playing.startsWith('ayah-') ? 'ayah' : playing.startsWith('word-') ? 'word' : ''
  const playingIssue = playingKind ? issues.find((issue) => `${playingKind}-${issue.id}` === playing) || null : null

  useEffect(() => {
    setSpokenPos(null)
    if (playingKind !== 'ayah' || !playingIssue) return undefined
    let cancelled = false
    let frame = 0
    fetchAyahWordTimings(QARI, playingIssue.surah_no, playingIssue.ayah_no).then((timings) => {
      if (cancelled || !timings?.words?.length) return
      const tick = () => {
        const audio = audioRef.current
        if (audio && audio.readyState >= 1) {
          const index = activeWordIndexFromTimings(audio.currentTime, timings)
          setSpokenPos(timings.words[index]?.position ?? null)
        }
        frame = window.requestAnimationFrame(tick)
      }
      tick()
    })
    return () => {
      cancelled = true
      window.cancelAnimationFrame(frame)
    }
  }, [playing, playingKind, playingIssue?.surah_no, playingIssue?.ayah_no])

  const playback = playingIssue
    ? {
        kind: playingKind,
        surah: playingIssue.surah_no,
        ayah: playingIssue.ayah_no,
        wordPos: playingKind === 'word' ? playingIssue.word_pos : spokenPos,
      }
    : null

  const playbackWords =
    playback && page
      ? page.lines
          .flatMap((line) => line.words)
          .filter((word) => !word.isEnd && word.surah === playback.surah && word.ayah === playback.ayah)
          .filter((word) => playback.kind === 'ayah' || word.wordPos === playback.wordPos)
      : []

  function focusIssue(issue) {
    setActiveId(issue.id)
    setPageNo(issue.page_no)
  }

  function moveDate(step) {
    const index = dateGroups.findIndex(([day]) => day === openDate)
    const next = dateGroups[index + step]
    if (next) setOpenDate(next[0])
    tabsRef.current?.scrollBy({ left: step * 180, behavior: 'smooth' })
  }

  async function toggle(issue) {
    if (issueStatus(issue) === 'verified') return
    const { data, error: e } = await markStudentIssue(student.id, student.mobile, issue.id, issueStatus(issue) === 'pending')
    if (e) setError(e.message || 'Could not update.')
    else setIssues((prev) => prev.map((i) => (i.id === data.id ? data : i)))
  }

  function openFromPage(huruf) {
    if (!huruf?.issue) return
    setSurahTab({ day: openDate, key: surahTabKey(huruf.issue) })
    setActiveId(huruf.issue.id)
    setPageNo(huruf.issue.page_no)
    window.requestAnimationFrame(() => {
      document.querySelector(`[data-issue-id="${huruf.issue.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
  }

  function jumpToPage() {
    if (!activeIssue) return
    window.requestAnimationFrame(() => {
      const target = [...document.querySelectorAll('.corr-student-page [data-word]')].find((el) => {
        const word = JSON.parse(el.getAttribute('data-word'))
        return word.surah === activeIssue.surah_no && word.ayah === activeIssue.ayah_no && word.wordPos === activeIssue.word_pos
      })
      ;(target || document.querySelector('.corr-student-page'))?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
    })
  }

  function stopPlayback() {
    const audio = audioRef.current
    playGenRef.current += 1
    pausedRef.current = false
    if (audio) audio.pause()
    stopAtRef.current = null
    clipStartRef.current = 0
    setPlaying('')
    setPaused(false)
  }

  function pausePlayback() {
    const audio = audioRef.current
    if (!audio || !playing) return
    pausedRef.current = true
    audio.pause()
    setPaused(true)
  }

  async function resumePlayback() {
    const audio = audioRef.current
    if (!audio || !playing) return
    pausedRef.current = false
    setPaused(false)
    try {
      await audio.play()
    } catch {
      pausedRef.current = true
      setPaused(true)
      setPlayNote('Could not play this recitation. Check the internet connection.')
    }
  }

  function toggleClip(key, start) {
    if (playing === key) {
      if (paused) resumePlayback()
      else pausePlayback()
      return
    }
    start()
  }

  async function playSrc(url, startSec, endSec, key) {
    const audio = audioRef.current
    if (!audio) return
    stopPlayback()
    const gen = playGenRef.current
    setPlayNote('')
    setPlaying(key)
    const load = (src) => new Promise((resolve, reject) => {
      audio.src = src
      audio.load()
      audio.addEventListener('loadedmetadata', resolve, { once: true })
      audio.addEventListener('error', () => reject(new Error('audio')), { once: true })
    })
    const start = async () => {
      const from = startSec || 0
      clipStartRef.current = from
      stopAtRef.current = null
      if (Math.abs(audio.currentTime - from) > 0.05) {
        await new Promise((resolve) => {
          const done = () => resolve()
          audio.addEventListener('seeked', done, { once: true })
          audio.currentTime = from
          window.setTimeout(done, 400)
        })
      }
      if (gen !== playGenRef.current) return
      stopAtRef.current = endSec ?? null
      await audio.play()
      if (gen !== playGenRef.current) return
      if (pausedRef.current) audio.pause()
    }
    const fail = () => {
      if (gen !== playGenRef.current) return
      setPlaying('')
      setPaused(false)
      setPlayNote('Could not play this recitation. Check the internet connection.')
    }
    try {
      await load(url)
      if (gen !== playGenRef.current) return
      await start()
    } catch {
      if (gen !== playGenRef.current) return
      const remote = url.startsWith('http') ? '' : url.replace(/^.*\/recitations/, REMOTE_AUDIO)
      if (!remote || remote === url) {
        fail()
        return
      }
      try {
        await load(remote)
        if (gen !== playGenRef.current) return
        await start()
      } catch {
        fail()
      }
    }
  }

  function playAyah(issue) {
    focusIssue(issue)
    playSrc(ayahAudioUrl(issue.surah_no, issue.ayah_no), 0, null, `ayah-${issue.id}`)
  }

  async function playWord(issue) {
    const key = `word-${issue.id}`
    focusIssue(issue)
    stopPlayback()
    const gen = playGenRef.current
    setPlayNote('')
    const timings = await fetchAyahWordTimings(QARI, issue.surah_no, issue.ayah_no)
    if (gen !== playGenRef.current) return
    const word = timings?.words?.find((w) => w.position === issue.word_pos)
    if (!word) {
      setPlayNote('Word timing is not available, so the full ayah is playing.')
      playAyah(issue)
      return
    }
    playSrc(ayahAudioUrl(issue.surah_no, issue.ayah_no), word.startMs / 1000, word.endMs / 1000, key)
  }

  function onTimeUpdate() {
    const audio = audioRef.current
    if (!audio || audio.paused || stopAtRef.current == null) return
    if (audio.currentTime + 0.02 < clipStartRef.current) return
    if (audio.currentTime >= stopAtRef.current) stopPlayback()
  }

  function clipLabel(kind, issue) {
    const key = `${kind}-${issue.id}`
    if (playing !== key) return kind === 'ayah' ? '▶ Ayah' : '▶ Word'
    if (paused) return 'Resume'
    return 'Pause'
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

      <audio
        ref={audioRef}
        preload="auto"
        onTimeUpdate={onTimeUpdate}
        onEnded={() => {
          stopAtRef.current = null
          clipStartRef.current = 0
          pausedRef.current = false
          setPlaying('')
          setPaused(false)
        }}
      />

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
          {playNote && (
            <p className="live-muted" role="status">
              {playNote}
            </p>
          )}

          {issues.length > 0 && (
            <div className="corr-filters">
              <label>
                Category
                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  <option value="">All categories</option>
                  {categoryOptions.map((id) => (
                    <option key={id} value={id}>
                      {categoryLabel(id)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Surah
                <select value={surahFilter} onChange={(e) => setSurahFilter(e.target.value)}>
                  <option value="">All surahs</option>
                  {surahOptions.map((n) => (
                    <option key={n} value={n}>
                      {surahName(n)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {visible.length === 0 ? (
            <div className="corr-empty">
              <p className="live-muted">
                {issues.length ? 'No pending corrections match these filters.' : 'Your mentor has not marked any corrections yet.'}
              </p>
              {issues.length > 0 && (
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    setCategoryFilter('')
                    setSurahFilter('')
                    setShowDone(true)
                  }}
                >
                  Show all corrections
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="corr-tab-row">
                <div className="corr-date-tabs" role="group" aria-label="Dates">
                  {(canScrollLeft || canScrollRight) && (
                    <button type="button" className="corr-date-arrow" disabled={dateGroups[0]?.[0] === openDate} onClick={() => moveDate(-1)} aria-label="Newer date">
                      ‹
                    </button>
                  )}
                  <div className="corr-date-track" ref={tabsRef}>
                    {dateGroups.map(([day, items]) => (
                      <button
                        key={day}
                        type="button"
                        data-day={day}
                        className={`corr-date-tab${openDate === day ? ' corr-date-tab--on' : ''}`}
                        aria-pressed={openDate === day}
                        onClick={() => setOpenDate(day)}
                      >
                        <span>{formatDay(day)}</span>
                        <b>
                          {items.length} {items.length === 1 ? 'mistake' : 'mistakes'}
                        </b>
                      </button>
                    ))}
                  </div>
                  {(canScrollLeft || canScrollRight) && (
                    <button type="button" className="corr-date-arrow" disabled={dateGroups[dateGroups.length - 1]?.[0] === openDate} onClick={() => moveDate(1)} aria-label="Older date">
                      ›
                    </button>
                  )}
                </div>

                <div className="corr-surah-tabs" role="group" aria-label="Surahs on this date" ref={surahTabsRef}>
                  {surahGroups.map(([key, items]) => (
                    <button
                      key={key}
                      type="button"
                      className={`corr-surah-tab${openSurah === key ? ' corr-surah-tab--on' : ''}`}
                      aria-pressed={openSurah === key}
                      onClick={() => setSurahTab({ day: openDate, key })}
                    >
                      <span>{key === 'session' ? 'Session' : surahName(Number(key))}</span>
                      <b aria-label={`${items.length} ${items.length === 1 ? 'mistake' : 'mistakes'}`}>{items.length}</b>
                    </button>
                  ))}
                </div>
              </div>

              <div className="corr-student-layout">
                <div className="corr-student-page">
                  {page ? (
                    <MushafPage
                      page={page}
                      issues={issueMap}
                      activeKey={activeKey}
                      background={background}
                      playback={playback}
                      onHuruf={openFromPage}
                      issuesOnly
                      hint="Tap a highlighted word to read the correction."
                    />
                  ) : (
                    <p className="live-muted">Opening the page…</p>
                  )}
                </div>

                <aside className="corr-student-detail">
                  <div className="corr-detail-head">
                    <div className="corr-cats corr-cats--detail">
                      {Object.entries(summary.counts)
                        .filter(([, count]) => count)
                        .map(([id, count]) => (
                          <span key={id}>
                            {categoryLabel(id)} {count}
                          </span>
                        ))}
                      {summary.notes ? <span>General {summary.notes}</span> : null}
                    </div>
                    <label>
                      <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />
                      Show practised
                    </label>
                  </div>
                  <ol className="corr-numbered">
                    {shown.map((issue, index) => (
                      <li
                        key={issue.id}
                        data-issue-id={issue.id}
                        className={`${issueStatus(issue) !== 'pending' ? 'corr-item--done' : ''}${activeId === issue.id ? ' corr-numbered--on' : ''}`}
                      >
                        <span className="corr-num">{index + 1}</span>
                        <button
                          type="button"
                          className="corr-open"
                          onClick={() => {
                            setActiveId(issue.id)
                            setPageNo(issue.page_no)
                          }}
                        >
                          <span className={`corr-letter${issue.scope === 'word' ? ' corr-letter--word' : ''}`} dir="rtl" lang="ar">
                            {issueTarget(issue)}
                          </span>
                          <span className="corr-info">
                            <span className="corr-line">
                              <b>
                                {issue.scope === 'session'
                                  ? 'Session'
                                  : `${surahName(issue.surah_no)} ${issue.surah_no}:${issue.ayah_no}`}
                              </b>
                              <small title={paraLabel(issue.juz_no)}>
                                Para {issue.juz_no} · page {pageInJuz(issue.page_no)}
                              </small>
                              {issue.word_text && (
                                <span
                                  className={`corr-word${
                                    playback &&
                                    playback.surah === issue.surah_no &&
                                    playback.ayah === issue.ayah_no &&
                                    playback.wordPos === issue.word_pos
                                      ? ' corr-word--spoken'
                                      : ''
                                  }`}
                                  dir="rtl"
                                  lang="ar"
                                >
                                  {issue.word_text}
                                </span>
                              )}
                            </span>
                            <span className="corr-tags">
                              {issueEntries(issue).map((entry) => (
                                <em key={`${entry.category}-${entry.subcategory || entry.label}`}>{entry.label}</em>
                              ))}
                              <em className={`corr-tag--status corr-tag--${issueStatus(issue)}`}>{statusLabel(issue)}</em>
                            </span>
                            {issue.note && <span className="corr-note">{issue.note}</span>}
                          </span>
                        </button>
                        <div className="corr-play">
                          {activeId === issue.id && issue.scope !== 'session' && (
                            <button type="button" className="btn ghost corr-jump" aria-label="View on page" title="View on page" onClick={jumpToPage}>
                              ↑ Page
                            </button>
                          )}
                          <button
                            type="button"
                            className={`btn ghost${playing === `ayah-${issue.id}` ? ' corr-play--on' : ''}`}
                            aria-label={playing === `ayah-${issue.id}` ? clipLabel('ayah', issue) : 'Play ayah'}
                            title="Play ayah"
                            onClick={() => toggleClip(`ayah-${issue.id}`, () => playAyah(issue))}
                          >
                            {clipLabel('ayah', issue)}
                          </button>
                          <button
                            type="button"
                            className={`btn ghost${playing === `word-${issue.id}` ? ' corr-play--on' : ''}`}
                            aria-label={playing === `word-${issue.id}` ? clipLabel('word', issue) : 'Play word'}
                            title="Play word"
                            onClick={() => toggleClip(`word-${issue.id}`, () => playWord(issue))}
                          >
                            {clipLabel('word', issue)}
                          </button>
                          {issueStatus(issue) === 'verified' ? (
                            <span className="corr-status">Verified</span>
                          ) : (
                            <button
                              type="button"
                              className="btn ghost"
                              title={issueStatus(issue) === 'practised' ? 'Reopen' : 'I practised this'}
                              onClick={() => toggle(issue)}
                            >
                              {issueStatus(issue) === 'practised' ? 'Reopen' : 'Mark practised'}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                </aside>
              </div>

              {playingIssue && (
                <div className="corr-now-playing" role="region" aria-label="Now playing">
                  <div className="corr-now-head">
                    <b>
                      {surahName(playingIssue.surah_no)} {playingIssue.surah_no}:{playingIssue.ayah_no}
                    </b>
                    <button type="button" className="btn ghost" onClick={paused ? resumePlayback : pausePlayback}>
                      {paused ? 'Resume' : 'Pause'}
                    </button>
                    <button type="button" className="btn ghost" onClick={stopPlayback}>
                      Stop
                    </button>
                  </div>
                  {playbackWords.length > 0 && (
                    <p className="corr-now-text" dir="rtl" lang="ar">
                      {playbackWords.map((word) => (
                        <span
                          key={word.wordPos}
                          ref={word.wordPos === playback.wordPos ? keepInView : undefined}
                          className={word.wordPos === playback.wordPos ? 'mushaf-word--spoken' : 'mushaf-word--reciting'}
                        >
                          {word.text}
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
