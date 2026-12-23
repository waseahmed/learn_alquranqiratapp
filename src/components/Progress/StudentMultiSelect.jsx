import { useEffect, useMemo, useRef, useState } from 'react'

/** Dropdown with checkboxes: pick several students at once (up to `max`). */
export default function StudentMultiSelect({ students, selected, onChange, max = 4 }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    function onDown(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false)
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? students.filter((s) => (s.full_name || '').toLowerCase().includes(q)) : students
  }, [students, query])

  const full = selected.length >= max

  function toggle(id) {
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id))
    else if (!full) onChange([...selected, id])
  }

  return (
    <div className="msel" ref={rootRef}>
      <button
        type="button"
        className="msel-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {selected.length ? `${selected.length} of ${max} selected` : 'Select students…'}
        <span aria-hidden>▾</span>
      </button>

      {open && (
        <div className="msel-panel" role="listbox" aria-multiselectable="true">
          <input
            type="search"
            className="msel-search"
            placeholder="Search…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <ul className="msel-list">
            {filtered.length === 0 && <li className="msel-empty">No students found</li>}
            {filtered.map((s) => {
              const checked = selected.includes(s.id)
              const disabled = !checked && full
              return (
                <li key={s.id}>
                  <label className={`msel-item${disabled ? ' msel-item--off' : ''}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggle(s.id)}
                    />
                    <span>{s.full_name}</span>
                  </label>
                </li>
              )
            })}
          </ul>
          <div className="msel-foot">
            <span>{full ? `Maximum ${max} students` : `Pick up to ${max}`}</span>
            {selected.length > 0 && (
              <button type="button" className="msel-clear" onClick={() => onChange([])}>
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
