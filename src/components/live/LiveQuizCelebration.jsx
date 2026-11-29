import { useEffect, useState } from 'react'
import ConfettiBurst from './ConfettiBurst'

const BALLOON_COLORS = ['#e8c66a', '#5ec4b8', '#f08a7a', '#8bc47a', '#9b7fd4', '#f5b8d4']

function LiveBalloons({ playKey }) {
  const balloons = Array.from({ length: 14 }, (_, i) => ({
    id: `${playKey}-${i}`,
    left: `${6 + ((i * 17) % 88)}%`,
    delay: `${(i % 7) * 0.35}s`,
    duration: `${4.5 + (i % 4) * 0.6}s`,
    color: BALLOON_COLORS[i % BALLOON_COLORS.length],
    size: 28 + (i % 3) * 10,
  }))

  return (
    <div className="live-celebration-balloons" aria-hidden>
      {balloons.map((b) => (
        <span
          key={b.id}
          className="live-celebration-balloon"
          style={{
            left: b.left,
            animationDelay: b.delay,
            animationDuration: b.duration,
            width: b.size,
            height: b.size * 1.25,
            background: `radial-gradient(circle at 35% 30%, #fff8, ${b.color})`,
          }}
        />
      ))}
    </div>
  )
}

export default function LiveQuizCelebration({
  playKey,
  children,
  onReplay,
  showReplay = true,
  className = '',
}) {
  const [burstId, setBurstId] = useState(0)

  useEffect(() => {
    setBurstId((id) => id + 1)
  }, [playKey])

  function handleReplay() {
    setBurstId((id) => id + 1)
    onReplay?.()
  }

  return (
    <div className={`live-celebration ${className}`.trim()}>
      <LiveBalloons playKey={`${playKey}-${burstId}`} />
      <ConfettiBurst active key={`confetti-${playKey}-${burstId}`} />
      <div className="live-celebration-content">{children}</div>
      {showReplay && (
        <div className="live-celebration-actions">
          <button type="button" className="btn ghost live-celebration-replay" onClick={handleReplay}>
            Replay celebration
          </button>
        </div>
      )}
    </div>
  )
}