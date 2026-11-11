import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  MET_DEPARTMENTS, MET_ERAS, MET_MEDIUMS, MET_PLACES, MET_THEMES, metBlockedUntil, resetMetBlock, searchMet,
} from '../sources/met.js'
import { Empty, ErrorState, Loading } from '../components/Status.jsx'
import Pagination from '../components/Pagination.jsx'

const PAGE = 18
const DEBOUNCE_MS = 400

function errorText(kind, seconds) {
  if (kind === 'offline') return 'Nėra interneto ryšio. Kai ryšys grįš, bandysime iš naujo patys.'
  if (kind === 'blocked') {
    return `Met muziejus laikinai riboja užklausas (per daug paspaudimų per trumpą laiką). `
      + `Bandysime vėl po ${seconds} s.`
  }
  return 'Met muziejus šiuo metu neatsako. Pabandykite dar kartą po kelių akimirkų.'
}
const FILTER_KEYS = ['department', 'place', 'era', 'medium', 'highlight', 'onView']

const SELECTS = [
  { key: 'department', label: 'Skyrius', options: MET_DEPARTMENTS },
  { key: 'place', label: 'Vieta', options: MET_PLACES },
  { key: 'era', label: 'Laikotarpis', options: MET_ERAS },
  { key: 'medium', label: 'Medžiaga', options: MET_MEDIUMS },
]

export default function Oddities() {
  // Search, filters and page live in the address bar, so Back, reload and shared links keep them.
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || MET_THEMES[0].q
  const page = Math.max(1, Number.parseInt(params.get('p'), 10) || 1)
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || '']))
  const activeCount = FILTER_KEYS.filter((k) => filters[k]).length

  const [draft, setDraft] = useState('')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('loading') // loading | error | ready
  const [reloadKey, setReloadKey] = useState(0)
  const listTop = useRef(null)

  const [errorKind, setErrorKind] = useState('') // blocked | offline | server
  const [retryIn, setRetryIn] = useState(0) // seconds until the automatic retry

  const paramsKey = params.toString()

  // Every change of search, filter or page loads again. We wait a moment first, so picking
  // three filters in a row sends one search instead of three; the old request is cancelled
  // so a slow old answer can't overwrite the new one.
  useEffect(() => {
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus('loading')
    const timer = setTimeout(() => {
      searchMet(query, { limit: PAGE, offset: (page - 1) * PAGE, filters, signal: controller.signal })
        .then((res) => {
          setItems(res.items)
          setTotal(res.total)
          setStatus('ready')
        })
        .catch((err) => {
          if (controller.signal.aborted) return
          console.error(err)
          setErrorKind(err.kind || 'server')
          setStatus('error')
        })
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // paramsKey covers query, page and filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsKey, reloadKey])

  // Blocked by the Met: count down and try again by itself when the pause is over.
  useEffect(() => {
    if (status !== 'error' || errorKind !== 'blocked') return
    const until = Math.max(metBlockedUntil(), Date.now() + 5000)
    const tick = () => {
      const left = Math.ceil((until - Date.now()) / 1000)
      if (left <= 0) setReloadKey((k) => k + 1)
      else setRetryIn(left)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [status, errorKind])

  // Offline: try again as soon as the browser says the internet is back.
  useEffect(() => {
    if (status !== 'error' || errorKind !== 'offline') return
    const back = () => setReloadKey((k) => k + 1)
    window.addEventListener('online', back)
    return () => window.removeEventListener('online', back)
  }, [status, errorKind])

  function retryNow() {
    resetMetBlock()
    setReloadKey((k) => k + 1)
  }

  // Change some params; any change except the page itself sends you back to page 1.
  function update(changes, { keepPage = false } = {}) {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!keepPage) next.delete('p')
    setParams(next)
  }

  function goToPage(p) {
    update({ p: p > 1 ? String(p) : '' }, { keepPage: true })
    listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function submitSearch(e) {
    e.preventDefault()
    // An empty search goes back to the first theme instead of doing nothing.
    update({ q: draft.trim() })
  }

  function clearFilters() {
    update(Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])))
  }

  const pages = Math.max(1, Math.ceil(total / PAGE))

  return (
    <section>
      <p className="eyebrow">Salė III</p>
      <h1>Keistenybės</h1>
      <p className="lead">
        Tikri keisti daiktai iš Metropoliteno meno muziejaus (Niujorkas) archyvo.
        Rodomi tik viešojo domeno (CC0) eksponatai su nuotrauka.
      </p>

      <div className="catalog-controls">
        <div className="chips" role="group" aria-label="Temos">
          {MET_THEMES.map((t) => (
            <button key={t.q} type="button" className={`chip${t.q === query ? ' active' : ''}`}
              aria-pressed={t.q === query} onClick={() => { setDraft(''); update({ q: t.q }) }}>
              {t.label}
            </button>
          ))}
        </div>

        <form className="search" onSubmit={submitSearch} role="search">
          <input type="search" maxLength={100} value={draft} onChange={(e) => setDraft(e.target.value)}
            placeholder="Ieškoti angliškai, pvz. skull, unicorn, clock" aria-label="Paieška Met kolekcijoje" />
          <button className="btn" type="submit">Ieškoti</button>
        </form>

        <fieldset className="filters">
          <legend>Filtrai{activeCount > 0 && ` (${activeCount})`}</legend>
          {SELECTS.map((s) => (
            <label key={s.key} className="filter">
              {s.label}
              <select value={filters[s.key]} onChange={(e) => update({ [s.key]: e.target.value })}>
                <option value="">Visi</option>
                {s.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          ))}
          <label className="check">
            <input type="checkbox" checked={Boolean(filters.highlight)}
              onChange={(e) => update({ highlight: e.target.checked ? '1' : '' })} />
            Tik muziejaus šedevrai
          </label>
          <label className="check">
            <input type="checkbox" checked={Boolean(filters.onView)}
              onChange={(e) => update({ onView: e.target.checked ? '1' : '' })} />
            Dabar eksponuojami salėse
          </label>
          {activeCount > 0 && (
            <button type="button" className="link-danger" onClick={clearFilters}>Išvalyti filtrus</button>
          )}
        </fieldset>

        <p className="search-note" ref={listTop}>
          Rodoma: <strong>{query}</strong>
          {status === 'ready' && total > 0 && <> · rasta {total.toLocaleString('lt-LT')} įrašų su nuotrauka</>}
        </p>
      </div>

      {status === 'loading' && <Loading text="Atrakinamos Met saugyklos…" />}
      {status === 'error' && <ErrorState text={errorText(errorKind, retryIn)} onRetry={retryNow} />}
      {status === 'ready' && total === 0 && (
        <Empty title="Nieko neradome">
          <p>Pagal „{query}“{activeCount > 0 && ' su šiais filtrais'} nėra eksponatų su nuotrauka.
            Pabandykite kitą žodį angliškai{activeCount > 0 && ' arba išvalykite filtrus'}.</p>
          {activeCount > 0 && <button className="btn btn-ghost" onClick={clearFilters}>Išvalyti filtrus</button>}
        </Empty>
      )}
      {status === 'ready' && total > 0 && page > pages && (
        <Empty title="Tokio puslapio nėra">
          <p>Paskutinis puslapis yra {pages}.</p>
          <button className="btn btn-ghost" onClick={() => goToPage(1)}>Į pirmą puslapį</button>
        </Empty>
      )}
      {status === 'ready' && total > 0 && page <= pages && items.length === 0 && (
        <Empty title="Šiame puslapyje nėra viešojo domeno eksponatų">
          <p>Visi šio puslapio įrašai saugomi autorių teisių, todėl jų nerodome. Pabandykite kitą puslapį.</p>
        </Empty>
      )}

      {status === 'ready' && items.length > 0 && (
        <ul className="catalog">
          {items.map((item) => (
            <li key={item.external_id} className="card">
              <div className="card-img">
                <img src={item.image_url} alt={item.title} loading="lazy" />
              </div>
              <div className="card-body">
                <span className="tag tag-oddity">Keistenybė</span>
                <h3 className="card-title">{item.title}</h3>
                <p className="card-meta">{[item.date, item.creator].filter(Boolean).join(' · ')}</p>
                <p className="card-credit">
                  <a href={item.source_url} target="_blank" rel="noopener noreferrer">{item.sourceName}</a>
                  {' · '}{item.license}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {status !== 'error' && total > PAGE && (
        <Pagination page={Math.min(page, pages)} pages={pages} onChange={goToPage} disabled={status === 'loading'} />
      )}
    </section>
  )
}
