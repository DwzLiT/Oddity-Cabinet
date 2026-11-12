import { useEffect, useState } from 'react'

// A picture that never stays an empty frame.
// Some museum servers sometimes don't deliver a file at all: CMA's image server answers
// "522" (its origin did not respond) after ~20 s, or never answers, for files it has not
// cached (often the large "print" file and the extra views). A plain <img> then showed nothing.
//
// srcs: the same picture in several sizes, best first, e.g. [large, small, catalog thumb].
// All of them are requested at once; whichever has loaded and is best is shown, so a small
// picture appears quickly and is swapped for the large one when (if) it arrives.
// While nothing has loaded a short note is shown; if every file fails, a "could not load" note.
const GIVE_UP_MS = 20000 // a file that has not arrived by then counts as failed

export default function FallbackImg({ srcs, alt }) {
  const list = [...new Set(srcs.filter(Boolean))]
  const key = list.join('|')
  // best = index in list of the best loaded file (-1 = none yet); failed = how many gave up.
  const [state, setState] = useState({ key: '', best: -1, failed: 0 })
  const current = state.key === key ? state : { key, best: -1, failed: 0 }

  useEffect(() => {
    const files = key ? key.split('|') : []
    let active = true
    const update = (change) => setState((s) => {
      if (!active) return s
      return change(s.key === key ? s : { key, best: -1, failed: 0 })
    })
    const loaders = files.map((src, i) => {
      const img = new Image()
      img.referrerPolicy = 'no-referrer'
      let done = false
      const fail = () => {
        if (done) return
        done = true
        update((s) => ({ ...s, failed: s.failed + 1 }))
      }
      const timer = setTimeout(fail, GIVE_UP_MS)
      // A file that arrives after the time limit is still used: it only makes things better.
      img.onload = () => {
        clearTimeout(timer)
        update((s) => (s.best === -1 || i < s.best ? { ...s, best: i } : s))
      }
      img.onerror = () => { clearTimeout(timer); fail() }
      img.src = src
      return { img, timer }
    })
    return () => {
      active = false
      for (const { img, timer } of loaders) {
        clearTimeout(timer)
        img.onload = null
        img.onerror = null
      }
    }
  }, [key])

  if (current.best >= 0) {
    return <img src={list[current.best]} alt={alt} referrerPolicy="no-referrer" />
  }
  const allFailed = list.length === 0 || current.failed >= list.length
  return (
    <span className="img-note" role="status">
      {allFailed ? 'Muziejaus serveris šios nuotraukos dabar nepateikia.' : 'Kraunama nuotrauka…'}
    </span>
  )
}
