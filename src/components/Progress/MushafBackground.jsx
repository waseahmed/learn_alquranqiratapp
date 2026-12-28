import { useEffect, useState } from 'react'

const KEY = 'aqqa-mushaf-bg'
const PRESETS = [
  { id: 'white', label: 'White', color: '#ffffff' },
  { id: 'cream', label: 'Cream', color: '#f7f1e3' },
  { id: 'sepia', label: 'Sepia', color: '#f3e6c8' },
  { id: 'mint', label: 'Mint', color: '#e7f3ea' },
  { id: 'sky', label: 'Sky', color: '#e7f2f6' },
]

function readColor() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved && /^#[0-9a-fA-F]{6}$/.test(saved)) return saved
  } catch {
    /* ignore */
  }
  return '#ffffff'
}

export function useMushafBackground() {
  const [color, setColor] = useState(readColor)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, color)
    } catch {
      /* ignore */
    }
  }, [color])

  return [color, setColor]
}

export default function MushafBackground({ color, onChange }) {
  return (
    <div className="mushaf-bg" role="group" aria-label="Page background">
      <span className="mushaf-bg-label">Background</span>
      {PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          className={`mushaf-bg-swatch${color.toLowerCase() === preset.color ? ' mushaf-bg-swatch--on' : ''}`}
          style={{ background: preset.color }}
          title={preset.label}
          aria-label={preset.label}
          aria-pressed={color.toLowerCase() === preset.color}
          onClick={() => onChange(preset.color)}
        />
      ))}
      <label className="mushaf-bg-custom">
        <span className="mushaf-bg-label">Custom</span>
        <input type="color" value={color} aria-label="Custom" title="Custom" onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  )
}
