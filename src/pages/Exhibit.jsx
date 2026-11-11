import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { getMetObject, metErrorText } from '../sources/met.js'
import { cmaErrorText, getCmaObject } from '../sources/cma.js'
import { getWellcomeObject, wellcomeErrorText } from '../sources/wellcome.js'
import { getInatObject, inatErrorText } from '../sources/inaturalist.js'
import { findDescriptions } from '../sources/wikipedia.js'
import { useMetRetry } from '../lib/useMetRetry.js'
import { Empty, ErrorState, Loading } from '../components/Status.jsx'

// Which sources this page can show.
const LOADERS = { met: getMetObject, cma: getCmaObject, wellcome: getWellcomeObject, inat: getInatObject }
const ERROR_TEXT = { met: metErrorText, cma: cmaErrorText, wellcome: wellcomeErrorText, inat: inatErrorText }
const CC0_URL = 'https://creativecommons.org/publicdomain/zero/1.0/'
// `search` is used when the visitor opened the link directly (not from the catalog).
const BACK = {
  met: { to: '/keistenybes', search: '', label: 'Atgal į keistenybes' },
  cma: { to: '/keistenybes', search: '?src=cma', label: 'Atgal į keistenybes' },
  wellcome: { to: '/keistenybes', search: '?src=wellcome', label: 'Atgal į keistenybes' },
  inat: { to: '/keistenybes', search: '?src=inat', label: 'Atgal į keistenybes' },
}

export default function Exhibit() {
  const { source, id } = useParams()
  const location = useLocation()
  const load = LOADERS[source]
  // The catalog passes its own address (filters + page), so "Atgal" returns to the same spot.
  const back = BACK[source] || { to: '/', label: 'Į pradžią' }
  const backTo = back.to + (location.state?.fromSearch ?? back.search ?? '')

  const [item, setItem] = useState(null)
  const [loadStatus, setStatus] = useState('loading') // loading | error | missing | ready
  // An unknown source is always "missing", even if the previous exhibit is still in state.
  const status = load ? loadStatus : 'missing'
  const [errorKind, setErrorKind] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [shown, setShown] = useState(0) // which picture is big: 0 = main, 1.. = extra

  const retry = useCallback(() => setReloadKey((k) => k + 1), [])
  const { retryIn, retryNow } = useMetRetry(status === 'error', errorKind, retry)

  useEffect(() => {
    if (!load) return
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus('loading')
    setShown(0)
    load(id, { signal: controller.signal })
      .then((data) => {
        setItem(data)
        setStatus(data ? 'ready' : 'missing')
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        console.error(err)
        setErrorKind(err.kind || 'server')
        setStatus('error')
      })
    return () => controller.abort()
  }, [load, id, reloadKey])

  // A real curator text from the museum (CMA, Wellcome) is the best description; then we don't ask Wikipedia.
  const hasCurator = loadStatus === 'ready' && item?.curatorText?.length > 0

  // Description from Wikipedia, loaded after the exhibit. It's optional: if Wikipedia is slow
  // or has nothing, the page simply shows no description block.
  const [desc, setDesc] = useState({ for: '', status: 'idle', data: null }) // idle | loading | ready | none
  const descKey = item ? `${item.source}:${item.external_id}` : ''
  useEffect(() => {
    if (loadStatus !== 'ready' || !item || hasCurator) return
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDesc({ for: descKey, status: 'loading', data: null })
    findDescriptions(item, { signal: controller.signal })
      .then((data) => setDesc({ for: descKey, status: data.length ? 'ready' : 'none', data }))
      .catch((err) => {
        if (controller.signal.aborted) return
        console.warn('Wikipedia description skipped:', err)
        setDesc({ for: descKey, status: 'none', data: null })
      })
    return () => controller.abort()
  }, [loadStatus, item, descKey, hasCurator])
  const description = hasCurator ? { status: 'curator', data: null }
    : desc.for === descKey ? desc : { status: 'loading', data: null }

  // Images are shown only when the museum marks them public domain (our content rule).
  const canShow = status === 'ready' && item.isPublicDomain && item.hasImage
  const pictures = canShow ? item.pictures : []
  const big = pictures[shown] || pictures[0]

  return (
    <section>
      <Link to={backTo} className="back-link">← {back.label}</Link>

      {status === 'loading' && <Loading text="Atrakinama vitrina…" />}
      {status === 'error' && (
        <ErrorState text={(ERROR_TEXT[source] || metErrorText)(errorKind, retryIn)} onRetry={retryNow} />
      )}
      {status === 'missing' && (
        <Empty title="Tokio eksponato nėra">
          <p>Galbūt muziejus jį pašalino iš savo kolekcijos arba nuoroda neteisinga.</p>
          <Link to={back.to} className="btn btn-ghost">{back.label}</Link>
        </Empty>
      )}
      {status === 'ready' && !canShow && (
        <Empty title="Šio eksponato parodyti negalime">
          <p>
            „{item.title}“ neturi nuotraukos su tinkama licencija (viešasis domenas, CC0, CC BY ar CC BY-SA),
            todėl pagal mūsų taisykles jo nerodome.
            Jį galite pamatyti <a href={item.source_url} target="_blank" rel="noopener noreferrer">šaltinio svetainėje</a>.
          </p>
        </Empty>
      )}

      {canShow && (
        <article className="exhibit-page">
          <div className="exhibit-media">
            <a href={big.large} target="_blank" rel="noopener noreferrer" className="exhibit-main"
              title="Atidaryti didelę nuotrauką naujame skirtuke">
              <img src={big.small} alt={item.alt || item.title} referrerPolicy="no-referrer" />
            </a>
            {pictures.length > 1 && (
              <ul className="thumbs" aria-label="Kitos nuotraukos">
                {pictures.map((pic, i) => (
                  <li key={pic.small}>
                    <button type="button" className={`thumb${i === shown ? ' active' : ''}`}
                      aria-label={`Nuotrauka ${i + 1}`} aria-pressed={i === shown} onClick={() => setShown(i)}>
                      <img src={pic.small} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="media-note">Paspauskite nuotrauką, kad atidarytumėte didelę versiją.</p>
          </div>

          <div className="exhibit-info">
            <span className="tag tag-oddity">Keistenybė</span>
            {item.isHighlight && <span className="badge">Muziejaus šedevras</span>}
            <h1 className="exhibit-h1">{item.title}</h1>
            <p className="exhibit-sub">{[item.objectName, item.date].filter(Boolean).join(' · ')}</p>

            {description.status === 'curator'
              ? <CuratorText title={item.curatorTitle} paragraphs={item.curatorText} funFact={item.funFact} />
              : <Description state={description} sourceUrl={item.source_url} sourceName={item.sourceName} />}

            <h2 className="info-title">Apie eksponatą</h2>
            <dl className="facts">
              <Fact label={item.authorLabel || 'Autorius'} value={[item.artist, item.artistBio].filter(Boolean).join(' — ')} />
              <Fact label="Kultūra" value={item.culture} />
              <Fact label="Šalis" value={item.country} />
              <Fact label="Kilmės vieta" value={item.place} />
              <Fact label="Laikotarpis" value={item.period} />
              <Fact label="Data" value={item.date} />
              <Fact label="Medžiaga" value={item.medium} />
              <Fact label="Matmenys" value={item.dimensions} />
              <Fact label="Klasifikacija" value={item.classification} />
              <Fact label="Muziejaus skyrius" value={item.department} />
              <Fact label="Kaip pateko į muziejų" value={item.creditLine} />
              <Fact label={item.idLabel || 'Inventoriaus nr.'} value={item.accessionNumber} />
              <Fact label="Galerija" value={item.gallery} />
              {(item.extraFacts || []).map((f) => <Fact key={f.label} label={f.label} value={f.value} />)}
            </dl>

            {item.tags.length > 0 && (
              <ul className="tags" aria-label="Temos">
                {item.tags.map((t) => <li key={t}>{t}</li>)}
              </ul>
            )}

            <div className="credit-box">
              <p className="credit-title">Šaltinis ir licencija</p>
              <p>
                <a href={item.source_url} target="_blank" rel="noopener noreferrer">{item.sourceName}</a>
                {' · '}{item.idLabel || 'Inv. nr.'} {item.accessionNumber || item.external_id}
              </p>
              {item.imageCredit && <p>Nuotrauka: {item.imageCredit}</p>}
              <p>
                {item.imageCredit ? 'Nuotraukos licencija' : 'Licencija'}:{' '}
                <a href={item.licenseUrl || CC0_URL} target="_blank" rel="noopener noreferrer">{item.license}</a>
                {' – '}{item.licenseNote || 'galima laisvai naudoti, nurodant šaltinį.'}
              </p>
              {description.status === 'ready' && <WikipediaCredit blocks={description.data} />}
              {description.status === 'curator' && (item.textCredit ? (
                <p>
                  {item.textCredit.label}:{' '}
                  <a href={item.textCredit.url} target="_blank" rel="noopener noreferrer">{item.textCredit.name}</a>, licencija{' '}
                  <a href={item.textCredit.licenseUrl} target="_blank" rel="noopener noreferrer">{item.textCredit.license}</a>.
                </p>
              ) : (
                <p>
                  Aprašymo tekstas: {item.sourceName}, taip pat viešasis domenas (CC0).
                </p>
              ))}
              <p className="credit-note">Tekstai rodomi originalo kalba (anglų).</p>
            </div>
          </div>
        </article>
      )}
    </section>
  )
}

// "own" = Wikipedia article about this very exhibit; "type" = general article about this kind of object.
const DESC_HEADING = {
  own: () => 'Apie šį eksponatą',
  species: () => 'Apie šią rūšį',
  genus: (term) => `Apie šią gentį (${term})`,
  cultureType: (term, title) => `Tokie daiktai šioje kultūroje: „${title}“`,
}
const DESC_HINT = {
  genus: 'Apie visą gentį, nes atskiro straipsnio apie šią rūšį Wikipedia neturi.',
  cultureType: 'Apie tokius daiktus toje kultūroje apskritai, ne apie šį konkretų eksponatą.',
}

function Description({ state, sourceUrl, sourceName }) {
  if (state.status === 'loading') return <p className="desc-loading">Ieškoma aprašymo Wikipedia…</p>
  if (state.status !== 'ready') {
    return (
      <section className="desc" aria-label="Aprašymas">
        <h2 className="info-title">Aprašymas</h2>
        <p className="desc-hint">
          Šiam eksponatui tinkamo aprašymo neradome. Daugiau informacijos rasite{' '}
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer">{sourceName} svetainėje</a>.
        </p>
      </section>
    )
  }
  // Only kinds this page knows how to label (protects against old data after an update).
  return state.data.filter((d) => DESC_HEADING[d.kind]).map((d) => (
    <section key={d.title} className="desc" aria-label="Aprašymas">
      <h2 className="info-title">{DESC_HEADING[d.kind](d.term, d.title)}</h2>
      {DESC_HINT[d.kind] && <p className="desc-hint">{DESC_HINT[d.kind]}</p>}
      <p className="desc-text" lang="en">{d.text}</p>
      <p className="desc-credit">
        Šaltinis: <a href={d.url} target="_blank" rel="noopener noreferrer">Wikipedia, „{d.title}“</a>
      </p>
    </section>
  ))
}

// The museum's own curator text (CMA). Plain text paragraphs; the license is named in the credits box.
function CuratorText({ title, paragraphs, funFact }) {
  return (
    <section className="desc" aria-label="Aprašymas">
      <h2 className="info-title">{title || 'Muziejaus kuratorių aprašymas'}</h2>
      {paragraphs.map((text, i) => <p key={i} className="desc-text" lang="en">{text}</p>)}
      {funFact && (
        <p className="desc-fact"><strong>Ar žinojote?</strong> <span lang="en">{funFact}</span></p>
      )}
    </section>
  )
}

// CC BY-SA requires naming the license; it's shown once, in the credits box at the bottom.
function WikipediaCredit({ blocks }) {
  if (!blocks?.length) return null
  return (
    <p>
      Aprašymų tekstai: Wikipedia ({blocks.map((d, i) => (
        <span key={d.title}>{i > 0 && ', '}<a href={d.url} target="_blank" rel="noopener noreferrer">„{d.title}“</a></span>
      ))}), licencija{' '}
      <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.lt" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>.
    </p>
  )
}

function Fact({ label, value }) {
  if (!value) return null
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  )
}
