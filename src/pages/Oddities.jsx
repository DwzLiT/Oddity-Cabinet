import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  MET_DEPARTMENTS, MET_ERAS, MET_MEDIUMS, MET_PLACES, MET_THEMES, metErrorText, searchMet,
} from '../sources/met.js'
import {
  CMA_DEPARTMENTS, CMA_ERAS, CMA_MEDIUMS, CMA_PLACES, CMA_THEMES, cmaErrorText, searchCma,
} from '../sources/cma.js'
import { WELLCOME_ERAS, WELLCOME_THEMES, searchWellcome, wellcomeErrorText } from '../sources/wellcome.js'
import { INAT_THEMES, inatErrorText, searchInat } from '../sources/inaturalist.js'
import { useMetRetry } from '../lib/useMetRetry.js'
import { Empty, ErrorState, Loading } from '../components/Status.jsx'
import Pagination from '../components/Pagination.jsx'
import CatalogViewer from '../components/CatalogViewer.jsx'

const PAGE = 18
const DEBOUNCE_MS = 400
const FILTER_KEYS = ['department', 'place', 'era', 'medium', 'highlight', 'onView']

// Museums and one nature source. Place, era and material use the same values everywhere they
// exist; departments differ. `checks` are the yes/no filters a source understands.
const MUSEUM_CHECKS = ['highlight', 'onView']
const PUBLIC_DOMAIN = 'Rodomi tik viešojo domeno (CC0) eksponatai su nuotrauka.'
const SOURCES = {
  cma: {
    label: 'CMA (Klivlendas)',
    name: 'Klivlando meno muziejaus (Cleveland Museum of Art)',
    lead: PUBLIC_DOMAIN,
    loading: 'Atrakinamos Klivlando saugyklos…',
    checks: MUSEUM_CHECKS,
    // Each museum has its own themes: CMA lacks some Met topics and is sorted by size.
    themes: CMA_THEMES,
    search: searchCma,
    errorText: cmaErrorText,
    selects: [
      { key: 'department', label: 'Skyrius', options: CMA_DEPARTMENTS },
      { key: 'place', label: 'Vieta', options: CMA_PLACES },
      { key: 'era', label: 'Laikotarpis', options: CMA_ERAS },
      { key: 'medium', label: 'Medžiaga', options: CMA_MEDIUMS },
    ],
  },
  wellcome: {
    label: 'Wellcome (medicina)',
    name: 'Wellcome Collection (Londonas) medicinos istorijos',
    lead: 'Rodomi tik viešojo domeno arba CC BY / CC BY-SA licencijos atvaizdai; prie kiekvieno nurodomas autorius ir licencija.',
    loading: 'Atveriamos Wellcome anatomijos spintos…',
    checks: [],
    themes: WELLCOME_THEMES,
    search: searchWellcome,
    errorText: wellcomeErrorText,
    selects: [{ key: 'era', label: 'Laikotarpis', options: WELLCOME_ERAS }],
  },
  inat: {
    label: 'iNaturalist (gamta)',
    name: 'gamtos stebėtojų platformos iNaturalist',
    lead: 'Tai ne muziejus: gyvus keistus organizmus gamtoje nufotografavo žmonės, o rūšį patvirtino bendruomenė. Rodomos tik CC0, CC BY ar CC BY-SA nuotraukos su autoriumi.',
    loading: 'Sekama pėdsakais per pelkes…',
    checks: [],
    themes: INAT_THEMES,
    search: searchInat,
    errorText: inatErrorText,
    selects: [],
  },
  met: {
    label: 'Met (Niujorkas)',
    name: 'Metropoliteno meno muziejaus (Niujorkas)',
    lead: PUBLIC_DOMAIN,
    loading: 'Atrakinamos Met saugyklos…',
    checks: MUSEUM_CHECKS,
    themes: MET_THEMES,
    search: searchMet,
    errorText: metErrorText,
    selects: [
      { key: 'department', label: 'Skyrius', options: MET_DEPARTMENTS },
      { key: 'place', label: 'Vieta', options: MET_PLACES },
      { key: 'era', label: 'Laikotarpis', options: MET_ERAS },
      { key: 'medium', label: 'Medžiaga', options: MET_MEDIUMS },
    ],
  },
}
const SOURCE_KEYS = Object.keys(SOURCES)
// Opened without ?src=: CMA (many curator texts, and no bot blocking like the Met's). The Met is last.
const DEFAULT_SOURCE = 'cma'
// Filters whose values mean something only in one museum.
const SOURCE_ONLY_KEYS = ['department']
const CHECK_LABELS = { highlight: 'Tik muziejaus šedevrai', onView: 'Dabar eksponuojami salėse' }
// When the Met refuses or doesn't answer, we show CMA instead of an error (a safety net for the
// presentation, in case the Met blocks the school network).
const FALLBACK_KINDS = ['blocked', 'server']

export default function Oddities() {
  // Search, filters and page live in the address bar, so Back, reload and shared links keep them.
  const [params, setParams] = useSearchParams()
  // Only known sources: anything else in the address falls back to the default one.
  const sourceKey = SOURCE_KEYS.includes(params.get('src')) ? params.get('src') : DEFAULT_SOURCE
  const source = SOURCES[sourceKey]
  const query = params.get('q') || source.themes[0].q
  const page = Math.max(1, Number.parseInt(params.get('p'), 10) || 1)
  // Only filters this source understands count (a leftover "?medium=Gold" means nothing at iNaturalist).
  const usable = [...source.selects.map((s) => s.key), ...source.checks]
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, usable.includes(k) ? params.get(k) || '' : '']))
  const activeCount = FILTER_KEYS.filter((k) => filters[k]).length

  const [draft, setDraft] = useState('')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  // Page slots can be a few more than real results (Met: highlights first, then the rest).
  const [pageTotal, setPageTotal] = useState(0)
  const [note, setNote] = useState('') // e.g. Wellcome: "duplicates left out, with description first"
  // Set when the Met failed and we show CMA instead: { kind } of the Met error.
  const [fallback, setFallback] = useState(null)
  const [status, setStatus] = useState('loading') // loading | error | ready
  const [reloadKey, setReloadKey] = useState(0)
  const listTop = useRef(null)
  // Exhibit open in the viewer (index on this page), or null.
  const [viewing, setViewing] = useState(null)
  const closeViewer = useCallback(() => setViewing(null), [])

  const [errorKind, setErrorKind] = useState('') // blocked | offline | server
  const retry = useCallback(() => setReloadKey((k) => k + 1), [])
  const { retryIn, retryNow } = useMetRetry(status === 'error' && sourceKey === 'met', errorKind, retry)
  // Which museum the shown cards really come from (CMA during a fallback).
  const shownKey = fallback ? 'cma' : sourceKey

  const paramsKey = params.toString()

  // Every change of search, filter or page loads again. We wait a moment first, so picking
  // three filters in a row sends one search instead of three; the old request is cancelled
  // so a slow old answer can't overwrite the new one.
  useEffect(() => {
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus('loading')
    setViewing(null)
    const options = { limit: PAGE, offset: (page - 1) * PAGE, filters, signal: controller.signal }
    async function load() {
      try {
        return { ...(await source.search(query, options)), fallback: null }
      } catch (err) {
        if (sourceKey !== 'met' || controller.signal.aborted || !FALLBACK_KINDS.includes(err.kind)) throw err
        console.warn('Met failed, showing CMA instead:', err)
        // The Met department means nothing at CMA, so that one filter is left out here.
        const shared = { ...filters, department: '' }
        try {
          return { ...(await searchCma(query, { ...options, filters: shared })), fallback: { kind: err.kind } }
        } catch (cmaErr) {
          // Both museums failed: show the Met error, so its automatic retry (countdown) still works.
          if (controller.signal.aborted) throw cmaErr
          console.warn('CMA fallback failed too:', cmaErr)
          throw err
        }
      }
    }
    const timer = setTimeout(() => {
      load()
        .then((res) => {
          setItems(res.items)
          setTotal(res.total)
          setPageTotal(res.pageTotal ?? res.total)
          setNote(res.note || '')
          setFallback(res.fallback)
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

  // A plain click opens the viewer; Ctrl/Cmd/Shift/middle click keeps the normal link behaviour.
  function openViewer(e, i) {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    setViewing(i)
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

  // Switching museum keeps the shared filters, but drops the department (filters the new source
  // doesn't know are ignored there, see `usable`). A typed search stays;
  // a theme becomes the other museum's theme with the same name (e.g. "Kuriozų kabinetai"),
  // or that museum's first theme if it has no such one (e.g. CMA has no "Automatai").
  function switchSource(key) {
    if (key === sourceKey) return
    const theme = source.themes.find((t) => t.q === query)
    const q = theme ? SOURCES[key].themes.find((t) => t.label === theme.label)?.q || '' : params.get('q') || ''
    update({ src: key === DEFAULT_SOURCE ? '' : key, q, ...Object.fromEntries(SOURCE_ONLY_KEYS.map((k) => [k, ''])) })
  }

  function clearFilters() {
    update(Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])))
  }

  const pages = Math.max(1, Math.ceil(pageTotal / PAGE))
  const fromSearch = paramsKey ? `?${paramsKey}` : ''
  // Show the theme's Lithuanian name ("Įvairūs") instead of the English search word.
  const themeLabel = source.themes.find((t) => t.q === query)?.label

  return (
    <section>
      <p className="eyebrow">Salė III</p>
      <h1>Keistenybės</h1>
      <p className="lead">
        Tikros keistenybės iš {SOURCES[shownKey].name} archyvo. {SOURCES[shownKey].lead}
      </p>

      <div className="catalog-controls">
        <div className="chips source-switch" role="group" aria-label="Muziejus">
          <span className="source-switch-label">Muziejus:</span>
          {Object.entries(SOURCES).map(([key, s]) => (
            <button key={key} type="button" className={`chip${key === sourceKey ? ' active' : ''}`}
              aria-pressed={key === sourceKey} onClick={() => switchSource(key)}>
              {s.label}
            </button>
          ))}
        </div>

        <div className="chips" role="group" aria-label="Temos">
          {source.themes.map((t) => (
            <button key={t.q} type="button" className={`chip${t.q === query ? ' active' : ''}`}
              aria-pressed={t.q === query} onClick={() => { setDraft(''); update({ q: t.q }) }}>
              {t.label}
            </button>
          ))}
        </div>

        <form className="search" onSubmit={submitSearch} role="search">
          <input type="search" maxLength={100} value={draft} onChange={(e) => setDraft(e.target.value)}
            placeholder={sourceKey === 'inat' ? 'Ieškoti rūšies angliškai arba lotyniškai, pvz. octopus' : 'Ieškoti angliškai, pvz. skull, unicorn, clock'}
            aria-label="Paieška kolekcijoje" />
          <button className="btn" type="submit">Ieškoti</button>
        </form>

        {(source.selects.length > 0 || source.checks.length > 0) && <fieldset className="filters">
          <legend>Filtrai{activeCount > 0 && ` (${activeCount})`}</legend>
          {source.selects.map((s) => (
            <label key={s.key} className="filter">
              {s.label}
              <select value={filters[s.key]} onChange={(e) => update({ [s.key]: e.target.value })}>
                <option value="">Visi</option>
                {s.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          ))}
          {source.checks.map((key) => (
            <label key={key} className="check">
              <input type="checkbox" checked={Boolean(filters[key])}
                onChange={(e) => update({ [key]: e.target.checked ? '1' : '' })} />
              {CHECK_LABELS[key]}
            </label>
          ))}
          {activeCount > 0 && (
            <button type="button" className="link-danger" onClick={clearFilters}>Išvalyti filtrus</button>
          )}
        </fieldset>}

        <p className="search-note" ref={listTop}>
          Rodoma: <strong>{themeLabel || query}</strong>
          {status === 'ready' && total > 0 && <> · rasta {total.toLocaleString('lt-LT')} įrašų su nuotrauka</>}
          {status === 'ready' && total > 0 && note && <> ({note})</>}
        </p>
      </div>

      {status === 'ready' && fallback && (
        <div className="notice" role="status">
          <p>
            {fallback.kind === 'blocked'
              ? 'Met muziejus laikinai riboja užklausas, todėl rodome eksponatus iš Klivlando meno muziejaus (CMA).'
              : 'Met muziejus šiuo metu neatsako, todėl rodome eksponatus iš Klivlando meno muziejaus (CMA).'}
            {filters.department && ' Filtras „Skyrius“ čia netaikomas.'}
          </p>
          <button type="button" className="btn btn-ghost" onClick={retryNow}>Bandyti Met dar kartą</button>
        </div>
      )}

      {status === 'loading' && <Loading text={source.loading} />}
      {status === 'error' && <ErrorState text={source.errorText(errorKind, retryIn)} onRetry={retryNow} />}
      {status === 'ready' && total === 0 && (
        <Empty title="Nieko neradome">
          <p>Pagal „{themeLabel || query}“{activeCount > 0 && ' su šiais filtrais'} nėra eksponatų su nuotrauka.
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
        <Empty title="Šiame puslapyje nėra tinkamos licencijos eksponatų">
          <p>Visi šio puslapio įrašai saugomi autorių teisių arba turi netinkamą licenciją, todėl jų nerodome.
            Pabandykite kitą puslapį.</p>
        </Empty>
      )}

      {status === 'ready' && items.length > 0 && (
        <ul className="catalog">
          {items.map((item, i) => (
            <li key={item.external_id} className="card">
              {/* Image and title open the exhibit in the viewer. They stay real links, so
                  Ctrl+click or "open in new tab" still opens the exhibit's own page. */}
              <Link to={`/eksponatas/${item.source}/${item.external_id}`} state={{ fromSearch }}
                onClick={(e) => openViewer(e, i)} className="card-img" tabIndex={-1} aria-hidden="true">
                <img src={item.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" />
              </Link>
              <div className="card-body">
                <span className="tag tag-oddity">Keistenybė</span>
                {item.isHighlight && <span className="tag tag-desc">Šedevras</span>}
                {item.hasDescription && <span className="tag tag-desc">Su aprašymu</span>}
                <h3 className="card-title">
                  <Link to={`/eksponatas/${item.source}/${item.external_id}`} state={{ fromSearch }}
                    onClick={(e) => openViewer(e, i)}>
                    {item.title}
                  </Link>
                </h3>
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
      {status === 'ready' && items.length > 0 && (
        <CatalogViewer cards={items} index={viewing} onClose={closeViewer} onIndex={setViewing} searchHint={query} />
      )}

      {status !== 'error' && pages > 1 && (
        <Pagination page={Math.min(page, pages)} pages={pages} onChange={goToPage} disabled={status === 'loading'} />
      )}
    </section>
  )
}
