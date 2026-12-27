import { paraLabel, surahName } from '../../data/mushafPages'
import { hurufKey } from '../../services/mushaf'

/**
 * One mushaf page. Each huruf is a button when `onHuruf` is given.
 * `issues` is a map of hurufKey -> issue, used to highlight marked letters.
 */
export default function MushafPage({ page, issues, activeKey, onHuruf }) {
  if (!page) return null
  const firstSurah = page.surahs[0]

  return (
    <div className="mushaf" dir="rtl" lang="ar">
      <div className="mushaf-head">
        <span>{paraLabel(page.juz)}</span>
        <span>{firstSurah ? surahName(firstSurah) : ''}</span>
        <span>
          Page {page.pageInJuz} · {page.page}
        </span>
      </div>
      {page.lines.map((line) => (
        <div key={line.line} className="mushaf-line">
          {line.words.map((word, wi) => {
            if (word.isEnd) {
              return (
                <span key={`end-${word.surah}-${word.ayah}-${wi}`} className="mushaf-ayah">
                  {word.text}
                </span>
              )
            }
            return (
              <span key={`${word.surah}-${word.ayah}-${word.wordPos}-${wi}`} className="mushaf-word">
                {word.letters.map((letter, li) => {
                  const key = hurufKey(word.surah, word.ayah, word.wordPos, li)
                  const issue = issues?.get(key)
                  const cls = [
                    'mushaf-hurf',
                    issue ? (issue.status === 'corrected' ? 'mushaf-hurf--done' : 'mushaf-hurf--issue') : '',
                    activeKey === key ? 'mushaf-hurf--on' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                  if (!onHuruf) {
                    return (
                      <span key={li} className={cls}>
                        {letter}
                      </span>
                    )
                  }
                  return (
                    <button
                      key={li}
                      type="button"
                      className={cls}
                      onClick={() => onHuruf({ ...word, letter, letterIndex: li, key, issue })}
                      title={issue ? 'Marked by mentor' : 'Mark this huruf'}
                    >
                      {letter}
                    </button>
                  )
                })}
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}
