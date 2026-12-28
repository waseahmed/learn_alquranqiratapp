import { categoryLabel } from '../../data/assessmentCatalog'
import { categoryCounts } from '../../services/mushaf'

function formatDay(iso) {
  if (!iso || iso === 'undated') return 'Undated'
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function CorrectionDateGroups({ groups, openDate, onToggle, children }) {
  if (!groups.length) return null
  return (
    <div className="corr-dates">
      {groups.map(([day, items]) => {
        const open = openDate === day
        const { counts, notes } = categoryCounts(items)
        return (
          <section key={day} className={`corr-date${open ? ' corr-date--open' : ''}`}>
            <button type="button" className="corr-date-head" aria-expanded={open} onClick={() => onToggle(day)}>
              <span>{formatDay(day)}</span>
              <b>
                {items.length} {items.length === 1 ? 'mistake' : 'mistakes'}
              </b>
            </button>
            {open && (
              <>
                <div className="corr-cats">
                  {Object.entries(counts)
                    .filter(([, count]) => count)
                    .map(([id, count]) => (
                      <span key={id}>
                        {categoryLabel(id)} {count}
                      </span>
                    ))}
                  {notes ? <span>Note {notes}</span> : null}
                </div>
                <ul className="corr-list">{items.map((issue) => children(issue))}</ul>
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}
