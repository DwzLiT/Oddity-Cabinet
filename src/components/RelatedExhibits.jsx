import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { findSimilar } from '../lib/similar.js'
import { Empty, Loading } from './Status.jsx'

// "Susiję eksponatai": exhibits related to this one (same source, see lib/similar.js).
// Opening one shows its own related exhibits, so the visitor can keep going from one to the next.
// The path itself is not shown (user decision): only "Kur pradėjote" = a way back to the first
// exhibit. The path is also used so already seen exhibits aren't suggested again.
//
// Two ways to use it:
// - In the catalog viewer: pass `trail` (steps before this exhibit), `onOpen(step)` and
//   `onStart()` (back to the first exhibit);
//   the viewer then shows the chosen exhibit in the same window.
// - On a page (exhibit / illusion page): pass nothing; cards are links and the path is kept in
//   the page address state (location.state.trail).
// Nothing is saved anywhere: the path lives only in this browser tab.
//
// A step: { source, id, title, image_url }

const SHOWN = 6
const MAX_TRAIL = 15 // older steps fall off the start of the path
// Results per exhibit, kept while the tab is open, so going back loads nothing again.
const cache = new Map()

const pagePath = (step) => (step.source === 'local'
  ? `/iliuzijos/${encodeURIComponent(step.id)}`
  : `/eksponatas/${step.source}/${encodeURIComponent(step.id)}`)

export default function RelatedExhibits({ item, searchHint = '', compact = false, trail: viewerTrail, onOpen, onStart }) {
  const location = useLocation()
  const inViewer = Boolean(onOpen)
  const state = location.state || {}
  const trail = inViewer ? (viewerTrail || []) : (Array.isArray(state.trail) ? state.trail : [])
  const key = `${item.source}:${item.external_id}`

  const [result, setResult] = useState(() => ({ for: key, list: cache.get(key) || null }))
  useEffect(() => {
    if (cache.has(key)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResult({ for: key, list: cache.get(key) })
      return
    }
    const controller = new AbortController()
    setResult({ for: key, list: null })
    // A few extra, because exhibits already on the path are not suggested again.
    findSimilar(item, { hint: searchHint, count: SHOWN + 4, signal: controller.signal }).then((list) => {
      if (controller.signal.aborted) return
      cache.set(key, list)
      setResult({ for: key, list })
    })
    return () => controller.abort()
    // Only a new exhibit (key) starts a new search: the illusion page builds `item` anew on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, searchHint])

  const list = result.for === key ? result.list : null
  const onPath = new Set(trail.map((s) => `${s.source}:${s.id}`))
  const shown = (list || []).filter((s) => !onPath.has(`${s.source}:${s.external_id}`)).slice(0, SHOWN)

  const here = { source: item.source, id: String(item.external_id), title: String(item.title || '').slice(0, 120) }
  const nextTrail = [...trail, here].slice(-MAX_TRAIL)
  // On pages, "Atgal" on the next page still goes to where the visitor started (catalog, "Atrasti").
  const keep = { back: state.back, fromSearch: state.fromSearch }
  const toTop = () => window.scrollTo(0, 0)

  // One card part: a button in the viewer, a link on a page. Called as a function
  // (not <Go>), so React does not see a new component type on every render.
  function go({ step, newTrail, toStart = false, children, ...rest }) {
    if (inViewer) {
      const open = () => (toStart ? onStart() : onOpen(step))
      return <button type="button" className="link-btn" onClick={open} {...rest}>{children}</button>
    }
    return <Link to={pagePath(step)} state={{ ...keep, trail: newTrail }} onClick={toTop} {...rest}>{children}</Link>
  }

  return (
    <section className={`related${compact ? ' related-compact' : ''}`} aria-labelledby={`related-${key}`}>
      <h2 id={`related-${key}`} className="related-title">Susiję eksponatai</h2>
      <p className="save-hint">
        Panašūs eksponatai iš to paties šaltinio. Paspauskite bet kurį – atsidarys {inViewer ? 'čia pat' : 'jo puslapis'},
        o po juo bus jo susiję eksponatai.
      </p>

      {trail.length > 0 && (
        <p className="related-start">
          ← Kur pradėjote:{' '}
          {go({ step: trail[0], newTrail: [], toStart: true, children: trail[0].title || 'Be pavadinimo' })}
        </p>
      )}

      {list === null && <Loading text="Ieškoma susijusių eksponatų…" />}
      {list !== null && shown.length === 0 && (
        <Empty title="Susijusių eksponatų neradome">
          <p>Šiame šaltinyje panašių eksponatų nėra.{trail.length > 0 && ' Pabandykite kitą eksponatą.'}</p>
        </Empty>
      )}
      {shown.length > 0 && (
        <ul className="catalog related-list">
          {shown.map((s) => {
            const step = { source: s.source, id: s.external_id, title: s.title, image_url: s.image_url }
            return (
              <li key={`${s.source}:${s.external_id}`} className="card">
                {go({
                  step, newTrail: nextTrail, tabIndex: -1, 'aria-hidden': 'true',
                  // Light background without a picture, and for illusions: their Commons drawings are
                  // black lines on a transparent background (invisible on the dark card).
                  className: `card-img related-img${s.image_url && s.source !== 'local' ? '' : ' card-img-light'}`,
                  children: s.image_url
                    ? <img src={s.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    : <span className="card-noimg">{s.title}</span>,
                })}
                <div className="card-body">
                  <h3 className="card-title related-card-title">
                    {go({ step, newTrail: nextTrail, children: s.title })}
                  </h3>
                  <p className="card-credit">
                    <a href={s.source_url} target="_blank" rel="noopener noreferrer">{s.sourceName}</a>
                    {s.license && <> · {s.license}</>}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
