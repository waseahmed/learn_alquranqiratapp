import { Fragment, useEffect, useRef } from 'react'
import { paraNameAr, surahNameAr, toArabicDigits } from '../../data/mushafPages'
import { issueCovers } from '../../services/assessmentIssues'
import { hurufKey, letterIndexAt } from '../../services/mushaf'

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
      const match = status === 'active' ? activeKey === key : status === 'done' ? done : issue && !done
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
export default function MushafPage({ page, issues, activeKey, onHuruf, background, hint }) {
  const rootRef = useRef(null)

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

  function clickWord(event, word) {
    if (!onHuruf) return
    const offset = caretOffset(event.currentTarget, event.clientX, event.clientY)
    const index = letterIndexAt(word.ranges, offset ?? 0)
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
    <div className="mushaf-sheet">
      <div className="mushaf" dir="rtl" lang="ar" ref={rootRef} style={background ? { '--mushaf-bg': background } : undefined}>
        <div className="mushaf-head">
          <span>{paraNameAr(page.juz)}</span>
          <span className="mushaf-page-no">{toArabicDigits(page.page)}</span>
          <span>{surah ? surahNameAr(surah) : ''}</span>
        </div>
        <div className="mushaf-frame">
          <div className="mushaf-body">
            {page.lines.map((line) => (
              <div key={line.line} className="mushaf-line">
                {line.words.map((word, wi) => {
                  if (word.isEnd) {
                    return (
                      <Fragment key={`end-${word.surah}-${word.ayah}-${wi}`}>
                        {' '}
                        <span className="mushaf-ayah">{toArabicDigits(word.ayah)}</span>
                      </Fragment>
                    )
                  }
                  return (
                    <Fragment key={`${word.surah}-${word.ayah}-${word.wordPos}-${wi}`}>
                      {wi > 0 ? ' ' : null}
                    <span
                      key={`${word.surah}-${word.ayah}-${word.wordPos}-${wi}`}
                      className={`mushaf-word${onHuruf ? ' mushaf-word--pick' : ''}`}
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
            ))}
          </div>
        </div>
        <div className="mushaf-foot">منزل</div>
      </div>
      {onHuruf && <p className="mushaf-hint">{hint || 'Click the Harf on the page to mark a tajweed or recitation issue.'}</p>}
    </div>
  )
}
