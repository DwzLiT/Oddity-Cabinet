import { useEffect, useState } from 'react'
import { metBlockedUntil, resetMetBlock } from '../sources/met.js'

// Automatic retry for Met errors, shared by the catalog and the exhibit page:
//  - blocked: count down until the pause is over, then call retry();
//  - offline: call retry() as soon as the browser is back online.
// Returns the seconds left and retryNow() for the "Bandyti dar kartą" button.
export function useMetRetry(isError, errorKind, retry) {
  const [retryIn, setRetryIn] = useState(0)

  useEffect(() => {
    if (!isError || errorKind !== 'blocked') return
    const until = Math.max(metBlockedUntil(), Date.now() + 5000)
    const tick = () => {
      const left = Math.ceil((until - Date.now()) / 1000)
      if (left <= 0) retry()
      else setRetryIn(left)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [isError, errorKind, retry])

  useEffect(() => {
    if (!isError || errorKind !== 'offline') return
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [isError, errorKind, retry])

  function retryNow() {
    resetMetBlock()
    retry()
  }

  return { retryIn, retryNow }
}
