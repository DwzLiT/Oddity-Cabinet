import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getDiscovery, pickRandom, prepareNextDiscovery, takePreparedDiscovery } from '../lib/discovery.js'
import { ILLUSION_VIEWS } from '../illusions/index.js'
import { categoryLabel } from '../illusions/list.js'
import { ErrorState, Loading, Empty } from '../components/Status.jsx'
import CatalogViewer from '../components/CatalogViewer.jsx'
import RarityRating from '../components/RarityRating.jsx'

const KINDS = [
  { id: 'any', label: 'Bet kas' },
  { id: 'illusion', label: 'Iliuzija' },
  { id: 'oddity', label: 'Keistenybė' },
]

// Salė I "Atrasti": the daily discovery ("Ar žinojai?") and the random exhibit.
// The page works on its own: nothing here moves the visitor to another page.
// The main card shows "Ar žinojai?" (a new one on every visit); a random pick takes its place,
// and "Grįžti" shows the same "Ar žinojai?" again (it stays loaded, only hidden).
// Oddities open in the catalog's viewer on top of this page, and only when the visitor clicks;
// a random illusion is shown right in the card, interactive. The viewer's ← / → walk through
// the oddities opened here during this visit.
export default function Explore() {
  const [pick, setPick] = useState(null) // the random exhibit shown instead of "Ar žinojai?"
  const [viewer, setViewer] = useState({ cards: [], index: null })
  const closeViewer = useCallback(() => setViewer((v) => ({ ...v, index: null })), [])
  const setIndex = useCallback((index) => setViewer((v) => ({ ...v, index })), [])
  // Opens a card; one already seen is not added twice.
  const openCard = useCallback((card) => setViewer((v) => {
    const key = (c) => `${c.source}:${c.external_id}`
    const at = v.cards.findIndex((c) => key(c) === key(card))
    if (at >= 0) return { cards: v.cards, index: at }
    return { cards: [...v.cards, card], index: v.cards.length }
  }), [])

  return (
    <section>
      <p className="eyebrow">Salė I</p>
      <h1>Atrasti</h1>
      <p className="lead">Kaskart užsukus – naujas atradimas iš muziejų saugyklų, o jei norisi rinktis – atsitiktinis eksponatas ar iliuzija.</p>

      <div className="explore-grid">
        <article className="daily" aria-live="polite">
          {pick && <RandomResult pick={pick} onOpen={openCard} onBack={() => setPick(null)} />}
          <div hidden={Boolean(pick)}><DailyDiscovery onOpen={openCard} /></div>
        </article>
        <RandomControls pick={pick} onPick={setPick} />
      </div>

      {viewer.cards.length > 0 && (
        <CatalogViewer cards={viewer.cards} index={viewer.index} onClose={closeViewer} onIndex={setIndex} />
      )}
    </section>
  )
}

const toCard = (item) => ({ source: item.source, external_id: item.external_id, title: item.title, image_url: item.image_url })

// "Ar žinojai?": a new exhibit with a fitting description each time the page is opened.
// A card prepared in the background during the previous visit is shown at once (no spinner);
// only when there is none are the museums asked while the visitor waits.
function DailyDiscovery({ onOpen }) {
  const [state, setState] = useState(() => {
    const ready = takePreparedDiscovery(0)
    return ready ? { status: 'ready', data: ready } : { status: 'loading', data: null }
  })
  const [reloadKey, setReloadKey] = useState(0)
  const retry = useCallback(() => setReloadKey((k) => k + 1), [])

  useEffect(() => {
    const ready = takePreparedDiscovery(reloadKey)
    if (ready) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState({ status: 'ready', data: ready })
      prepareNextDiscovery()
      return undefined
    }
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ status: 'loading', data: null })
    getDiscovery({ signal: controller.signal })
      .then((data) => {
        setState({ status: data ? 'ready' : 'empty', data })
        if (data) prepareNextDiscovery()
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        console.warn('Daily discovery failed:', err)
        setState({ status: 'error', data: null })
      })
    return () => controller.abort()
  }, [reloadKey])

  const d = state.data
  const open = () => onOpen(toCard(d.item))

  return (
    <>
      <div className="daily-head">
        <p className="daily-kicker">Ar žinojai?</p>
        {state.status !== 'loading' && <button type="button" className="link-btn daily-back" onClick={retry}>Kitas atradimas →</button>}
      </div>
      {state.status === 'loading' && <Loading text="Ieškomas atradimas…" />}
      {state.status === 'error' && (
        <ErrorState text="Nepavyko įkelti atradimo: muziejai šiuo metu neatsako." onRetry={retry} />
      )}
      {state.status === 'empty' && (
        <Empty title="Atradimo nerasta">
          <p>Muziejai negrąžino nė vieno eksponato su tinkamu aprašymu. Pabandykite „Kitas atradimas“ arba atsitiktinį eksponatą.</p>
        </Empty>
      )}
      {state.status === 'ready' && d && (
        <div className="daily-body">
          <button type="button" className="daily-img" onClick={open} aria-label={`Apžiūrėti: ${d.item.title}`}>
            <img src={d.item.image_url} alt="" referrerPolicy="no-referrer" />
          </button>
          <div className="daily-text">
            <h2 className="daily-title">{d.item.title}</h2>
            <p className="card-meta">{[d.item.creator, d.item.date].filter(Boolean).join(' · ')}</p>
            <p className="daily-fact" lang="en">{d.text}</p>
            <button type="button" className="btn btn-ghost" onClick={open}>Apžiūrėti eksponatą</button>
            <Credits item={d.item} themeLabel={d.themeLabel} textCredit={d.textCredit} />
          </div>
        </div>
      )}
    </>
  )
}

// Source, picture license and (for the daily text) the text's own license.
function Credits({ item, themeLabel, textCredit }) {
  return (
    <p className="card-credit">
      {themeLabel && <>Tema „{themeLabel}“ · </>}
      <a href={item.source_url} target="_blank" rel="noopener noreferrer">{item.sourceName}</a>
      {item.creator && item.source !== 'cma' && <> · {item.creator}</>}
      {' · Nuotrauka: '}
      {item.licenseUrl
        ? <a href={item.licenseUrl} target="_blank" rel="noopener noreferrer">{item.license}</a>
        : item.license}
      {textCredit && (
        <>
          {' · Tekstas: '}
          <a href={textCredit.url} target="_blank" rel="noopener noreferrer">{textCredit.name}</a>,{' '}
          <a href={textCredit.licenseUrl} target="_blank" rel="noopener noreferrer">{textCredit.license}</a>
        </>
      )}
    </p>
  )
}

// "Atsitiktinis eksponatas": the controls. The pick is shown in the main card (see Explore).
function RandomControls({ pick, onPick }) {
  // The choice lives in the address (?tipas=oddity), so a reload keeps it.
  const [params, setParams] = useSearchParams()
  const kind = KINDS.some((k) => k.id === params.get('tipas')) ? params.get('tipas') : 'any'
  const setKind = (id) => setParams(id === 'any' ? {} : { tipas: id }, { replace: true })
  const [status, setStatus] = useState('idle') // idle | loading | error
  const controllerRef = useRef(null)

  useEffect(() => () => controllerRef.current?.abort(), [])

  async function go() {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setStatus('loading')
    try {
      const next = await pickRandom(kind, { avoid: pick?.key || '', signal: controller.signal })
      onPick(next)
      setStatus('idle')
      // On a phone the main card is above the button: bring it into view, without opening anything.
      requestAnimationFrame(() => document.querySelector('.daily')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
    } catch {
      if (!controller.signal.aborted) setStatus('error')
    }
  }

  return (
    <aside className="random-box" aria-labelledby="random-title">
      <h2 id="random-title" className="save-title">Atsitiktinis eksponatas</h2>
      <p className="save-hint">Nežinote, nuo ko pradėti? Leiskite kabinetui pasirinkti už jus.</p>
      <div className="chips" role="group" aria-label="Ko ieškoti">
        {KINDS.map((k) => (
          <button key={k.id} type="button" className={`chip${kind === k.id ? ' active' : ''}`}
            aria-pressed={kind === k.id} onClick={() => { setKind(k.id); setStatus('idle') }}>
            {k.label}
          </button>
        ))}
      </div>
      <button type="button" className="btn random-btn" onClick={go} disabled={status === 'loading'}>
        {status === 'loading' ? 'Ieškoma…' : pick ? '🎲 Kitas atsitiktinis' : '🎲 Rodyti atsitiktinį'}
      </button>
      {status === 'error' && (
        <p className="msg msg-error" role="alert">Nepavyko rasti atsitiktinio eksponato: muziejai neatsako. Bandykite dar kartą.</p>
      )}
      <p className="card-credit">Keistenybės iš Klivlando meno muziejaus, Wellcome Collection ir iNaturalist; iliuzijos – mūsų pačių.</p>
    </aside>
  )
}

// The random pick in the main card, with a way back to "Ar žinojai?".
function RandomResult({ pick, onOpen, onBack }) {
  return (
    <>
      <div className="daily-head">
        <p className="daily-kicker">Atsitiktinis eksponatas</p>
        <button type="button" className="link-btn daily-back" onClick={onBack}>← Grįžti prie „Ar žinojai?“</button>
      </div>
      {pick.illusion
        ? <RandomIllusion illusion={pick.illusion} />
        : <RandomOddity pick={pick} onOpen={onOpen} />}
    </>
  )
}

function RandomOddity({ pick, onOpen }) {
  const { item } = pick
  const open = () => onOpen(pick.card)
  return (
    <div className="daily-body">
      <button type="button" className="daily-img" onClick={open} aria-label={`Apžiūrėti: ${item.title}`}>
        <img src={item.image_url} alt="" referrerPolicy="no-referrer" />
      </button>
      <div className="daily-text">
        <span className="tag tag-oddity">Keistenybė</span>
        <h2 className="daily-title">{item.title}</h2>
        <p className="card-meta">{[item.date, item.creator].filter(Boolean).join(' · ')}</p>
        <button type="button" className="btn btn-ghost" onClick={open}>Apžiūrėti eksponatą</button>
        <Credits item={item} themeLabel={pick.themeLabel} />
      </div>
    </div>
  )
}

// The illusion itself, interactive, right in the card (the same drawing as in "Iliuzijos").
function RandomIllusion({ illusion }) {
  const View = ILLUSION_VIEWS[illusion.id]
  if (!View) return null
  const item = { type: 'illusion', source: 'local', external_id: illusion.id, title: illusion.title }
  return (
    <div className="random-illusion">
      <span className="tag tag-illusion">Iliuzija · {categoryLabel(illusion.category)}</span>
      <h2 className="daily-title">{illusion.title}</h2>
      <p className="lead">{illusion.task}</p>
      <div className="ill-layout">
        <div className="ill-main"><View key={illusion.id} /></div>
        <div className="ill-side">
          <h3 className="info-title">Kodėl taip nutinka?</h3>
          {illusion.why.map((t, i) => <p key={i} className="desc-text">{t}</p>)}
          <p className="desc-credit">Iliuziją aprašė {illusion.author}, {illusion.year} m. Interaktyvi versija nupiešta šiam projektui.</p>
          <RarityRating key={illusion.id} item={item} />
        </div>
      </div>
    </div>
  )
}
