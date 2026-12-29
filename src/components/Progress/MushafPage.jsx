import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { paraNameAr, surahNameAr, toArabicDigits } from '../../data/mushafPages'
import { issueCovers } from '../../services/assessmentIssues'
import { BISMILLAH, hurufKey, letterIndexAt } from '../../services/mushaf'

function caretOffset(wordEl, clientX, clientY) {
  let node = null
  let offset = 0
  if (document.caretRangeFromPoint) {
    const range = document.caretRangeFromPoint(clientX, clientY)
    node = range?.startContainer
    offset = range?.startOffset ?? 0
  } else if (document.caretPositionFromPoint) {
    const pos = document.caretPositionFromPoint(clientX, clientY)
    node = pos?.offsetNode
    offset = pos?.offset ?? 0
  }
  if (!node || !wordEl.contains(node)) return null
  if (node.nodeType === Node.TEXT_NODE) return offset
  return null
}

/** Pick the Harf whose glyph box is under the pointer, which is steadier than a caret on touch screens. */
function letterUnderPointer(wordEl, ranges, clientX) {
  const text = wordEl.firstChild
  if (!text || text.nodeType !== Node.TEXT_NODE) return -1
  const range = document.createRange()
  let best = -1
  let bestDistance = Infinity
  ranges.forEach((r, i) => {
    range.setStart(text, r.start)
    range.setEnd(text, Math.min(r.end, text.textContent.length))
    const box = range.getBoundingClientRect()
    if (!box.width) return
    const distance = clientX < box.left ? box.left - clientX : clientX > box.right ? clientX - box.right : 0
    const center = Math.abs(clientX - (box.left + box.right) / 2)
    const score = distance * 1000 + center
    if (score < bestDistance) {
      best = i
      bestDistance = score
    }
  })
  return best
}

/** Size the mushaf text so the longest printed line fills the page width on one row. */
function fitLines(root) {
  const body = root.querySelector('.mushaf-body')
  if (!body) return
  const lines = [...body.querySelectorAll('.mushaf-line:not(.mushaf-line--title)')]
  if (!lines.length) return
  const base = 24
  body.style.setProperty('--mushaf-fit', `${base}px`)
  body.classList.add('mushaf-body--measure')
  const style = getComputedStyle(lines[0])
  const available = lines[0].clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  const range = document.createRange()
  const widths = lines.map((line) => {
    range.selectNodeContents(line)
    return range.getBoundingClientRect().width
  })
  body.classList.remove('mushaf-body--measure')
  const widest = Math.max(...widths)
  if (!widest || available <= 0) {
    body.style.removeProperty('--mushaf-fit')
    return
  }
  const size = Math.floor(((base * available) / widest) * 0.97 * 10) / 10
  body.style.setProperty('--mushaf-fit', `${size}px`)
  lines.forEach((line, i) => {
    line.toggleAttribute('data-short', widths[i] < widest * 0.6)
  })
}

function wordKey(word) {
  return `word:${word.surah}:${word.ayah}:${word.wordPos}`
}

function issueFor(issues, word, letterIndex) {
  if (!issues) return null
  const direct = issues.get(hurufKey(word.surah, word.ayah, word.wordPos, letterIndex))
  if (direct) return direct
  for (const issue of issues.values()) {
    if (issueCovers(issue, word.surah, word.ayah, word.wordPos, letterIndex, word.ranges.length)) return issue
  }
  return null
}

function rangesFor(root, issues, activeKey, status) {
  const ranges = []
  if (!root) return ranges
  root.querySelectorAll('[data-word]').forEach((el) => {
    const text = el.firstChild
    if (!text || text.nodeType !== Node.TEXT_NODE) return
    const word = JSON.parse(el.getAttribute('data-word'))
    word.ranges.forEach((r, i) => {
      const key = hurufKey(word.surah, word.ayah, word.wordPos, i)
      const issue = issueFor(issues, word, i)
      const done = issue && (issue.status === 'corrected' || issue.status === 'practised' || issue.status === 'verified')
      const active = activeKey === key || activeKey === wordKey(word)
      const match = status === 'active' ? active : status === 'done' ? done : issue && !done
      if (!match) return
      const range = document.createRange()
      range.setStart(text, r.start)
      range.setEnd(text, Math.min(r.end, text.textContent.length))
      ranges.push(range)
    })
  })
  return ranges
}

/**
 * Printed 15-line Hafizi page. Words stay joined, as in the mushaf.
 * When `onHuruf` is set, a click on a letter opens the correction for that huruf.
 */
export default function MushafPage({ page, issues, activeKey, onHuruf, background, hint, playback, issuesOnly, wholeWord }) {
  const rootRef = useRef(null)
  const sheetRef = useRef(null)
  const [zoomed, setZoomed] = useState(false)

  useLayoutEffect(() => {
    const root = rootRef.current
    const sheet = sheetRef.current
    if (!page || !root || !sheet) return undefined
    let width = 0
    let cancelled = false
    const fit = () => {
      if (!cancelled) fitLines(root)
    }
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width)
      if (next === width) return
      width = next
      fit()
    })
    observer.observe(sheet)
    fit()
    document.fonts?.ready.then(fit)
    document.fonts?.addEventListener?.('loadingdone', fit)
    return () => {
      cancelled = true
      observer.disconnect()
      document.fonts?.removeEventListener?.('loadingdone', fit)
    }
  }, [page, zoomed])

  useEffect(() => {
    if (!page || typeof CSS === 'undefined' || !CSS.highlights) return undefined
    const root = rootRef.current
    CSS.highlights.set('aqqa-issue', new Highlight(...rangesFor(root, issues, activeKey, 'issue')))
    CSS.highlights.set('aqqa-done', new Highlight(...rangesFor(root, issues, activeKey, 'done')))
    CSS.highlights.set('aqqa-active', new Highlight(...rangesFor(root, issues, activeKey, 'active')))
    return () => {
      CSS.highlights.delete('aqqa-issue')
      CSS.highlights.delete('aqqa-done')
      CSS.highlights.delete('aqqa-active')
    }
  }, [page, issues, activeKey])

  if (!page) return null
  const surah = page.surahs[0]

  function inPlayback(word) {
    return Boolean(playback && playback.surah === word.surah && playback.ayah === word.ayah)
  }

  function playbackClass(word) {
    if (!inPlayback(word)) return ''
    const spoken = playback.wordPos === word.wordPos ? ' mushaf-word--spoken' : ''
    return playback.kind === 'ayah' ? ` mushaf-word--reciting${spoken}` : spoken
  }

  function clickWord(event, word) {
    if (!onHuruf) return
    if (wholeWord) {
      const first = word.ranges[0]
      if (!first) return
      const saved = [...(issues?.values() || [])].filter(
        (issue) =>
          issue.surah_no === word.surah &&
          issue.ayah_no === word.ayah &&
          issue.word_pos === word.wordPos &&
          ['harf', 'word'].includes(issue.scope || 'harf'),
      )
      const wordIssue = saved.find((issue) => issue.scope === 'word')
      onHuruf({
        ...word,
        letter: wordIssue?.letter_text || first.letter,
        letterIndex: wordIssue ? Math.max(0, wordIssue.letter_index) : 0,
        key: wordKey(word),
        wholeWord: true,
        saved,
        issue: wordIssue || null,
      })
      return
    }
    let index = letterUnderPointer(event.currentTarget, word.ranges, event.clientX)
    if (index < 0) {
      const offset = caretOffset(event.currentTarget, event.clientX, event.clientY)
      index = letterIndexAt(word.ranges, offset ?? 0)
    }
    if (issuesOnly && !issueFor(issues, word, index)) {
      let nearest = -1
      word.ranges.forEach((_, i) => {
        if (issueFor(issues, word, i) && (nearest < 0 || Math.abs(i - index) < Math.abs(nearest - index))) nearest = i
      })
      if (nearest < 0) return
      index = nearest
    }
    const range = word.ranges[index]
    if (!range) return
    const key = hurufKey(word.surah, word.ayah, word.wordPos, index)
    onHuruf({
      ...word,
      letter: range.letter,
      letterIndex: index,
      key,
      issue: issueFor(issues, word, index),
    })
  }

  return (
    <div
      className={`mushaf-sheet${zoomed ? ' mushaf-sheet--zoomed' : ''}${page.page <= 2 ? ' mushaf-sheet--opening' : ''}`}
      ref={sheetRef}
    >
      <div className="mushaf-tools">
        <button type="button" className="btn ghost mushaf-zoom" aria-pressed={zoomed} onClick={() => setZoomed((z) => !z)}>
          {zoomed ? 'Fit page to screen' : 'Zoom in'}
        </button>
        {onHuruf && <p className="mushaf-hint mushaf-hint--top">{hint || 'Tap the Harf on the page to mark a tajweed or recitation issue.'}</p>}
      </div>
      <div className="mushaf-viewport" dir="rtl">
        <div className="mushaf" dir="rtl" lang="ar" ref={rootRef} style={background ? { '--mushaf-bg': background } : undefined}>
          <div className="mushaf-head">
            <span>{paraNameAr(page.juz)}</span>
            <span className="mushaf-page-no">{toArabicDigits(page.page)}</span>
            <span>{surah ? surahNameAr(surah) : ''}</span>
          </div>
          <div className="mushaf-frame">
            <div className="mushaf-body">
              {page.lines.map((line) =>
                line.kind === 'title' ? (
                  <div key={line.line} className="mushaf-line mushaf-line--title">
                    <span>سُورَةُ {surahNameAr(line.surah)}</span>
                  </div>
                ) : line.kind === 'bismillah' && !line.words.length ? (
                  <div key={line.line} className="mushaf-line mushaf-line--bismillah">
                    {BISMILLAH}
                  </div>
                ) : (
                  <div key={line.line} className={`mushaf-line${line.kind === 'bismillah' ? ' mushaf-line--bismillah' : ''}`}>
                    {line.words.map((word, wi) => {
                      if (word.isEnd) {
                        return (
                          <Fragment key={`end-${word.surah}-${word.ayah}-${wi}`}>
                            {' '}
                            <span className={`mushaf-ayah${playback?.kind === 'ayah' && inPlayback(word) ? ' mushaf-ayah--reciting' : ''}`}>
                              {toArabicDigits(word.ayah)}
                            </span>
                          </Fragment>
                        )
                      }
                      return (
                        <Fragment key={`${word.surah}-${word.ayah}-${word.wordPos}-${wi}`}>
                          {wi > 0 ? ' ' : null}
                        <span
                          key={`${word.surah}-${word.ayah}-${word.wordPos}-${wi}`}
                          className={`mushaf-word${onHuruf && (!issuesOnly || word.ranges.some((_, i) => issueFor(issues, word, i))) ? ' mushaf-word--pick' : ''}${playbackClass(word)}`}
                          data-word={JSON.stringify({
                            surah: word.surah,
                            ayah: word.ayah,
                            wordPos: word.wordPos,
                            ranges: word.ranges,
                          })}
                          onClick={onHuruf ? (e) => clickWord(e, word) : undefined}
                        >
                          {word.text}
                        </span>
                        </Fragment>
                      )
                    })}
                  </div>
                ),
              )}
            </div>
          </div>
          <div className="mushaf-foot">منزل</div>
        </div>
      </div>
      {onHuruf && <p className="mushaf-hint">{hint || 'Tap the Harf on the page to mark a tajweed or recitation issue.'}</p>}
    </div>
  )
}
