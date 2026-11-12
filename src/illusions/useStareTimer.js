import { useEffect, useState } from 'react'

// For "stare, then look" illusions: idle -> stare (N s) -> after (M s) -> idle.
// left = seconds left in the current phase.
export function useStareTimer() {
  const [phase, setPhase] = useState('idle')
  const [left, setLeft] = useState(0)
  const [afterFor, setAfterFor] = useState(10)

  useEffect(() => {
    if (phase === 'idle') return
    const timer = setInterval(() => setLeft((s) => s - 1), 1000)
    return () => clearInterval(timer)
  }, [phase])

  useEffect(() => {
    if (phase === 'idle' || left > 0) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (phase === 'stare') { setPhase('after'); setLeft(afterFor) } else setPhase('idle')
  }, [phase, left, afterFor])

  return {
    phase,
    left,
    start(stareSeconds, afterSeconds = 10) {
      setAfterFor(afterSeconds)
      setPhase('stare')
      setLeft(stareSeconds)
    },
    stop() { setPhase('idle') },
  }
}
