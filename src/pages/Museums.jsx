import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadMuseumList, museumsErrorText } from '../sources/museums.js'
import { Empty, ErrorState, Loading } from '../components/Status.jsx'

// "Makabriški muziejai": a curated list of real museums of medical and macabre oddities.
export default function Museums() {
  const [museums, setMuseums] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | ready
  const [errorKind, setErrorKind] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const retry = useCallback(() => setReloadKey((k) => k + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus('loading')
    loadMuseumList({ signal: controller.signal })
      .then((list) => {
        setMuseums(list)
        setStatus('ready')
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        console.error(err)
        setErrorKind(err.kind || 'server')
        setStatus('error')
      })
    return () => controller.abort()
  }, [reloadKey])

  return (
    <section>
      <p className="eyebrow">Salė IV</p>
      <h1>Makabriški muziejai</h1>
      <p className="lead">
        Keisčiausi tikri pasaulio muziejai: mumijos, kaulinės, anatominiai preparatai ir parazitai.
        Tekstai iš Wikipedia, o nuotraukas Wikimedia Commons įkėlė lankytojai. Rodomos tik nuotraukos,
        kurias leidžia naudoti jų licencija.
      </p>
      <p className="notice-inline" role="note">
        Dėmesio: šiuose muziejuose saugomi žmonių palaikai ir medicininiai preparatai. Kai kurios nuotraukos gali būti nemalonios.
      </p>

      {status === 'loading' && <Loading text="Atrakinamos kriptos durys…" />}
      {status === 'error' && <ErrorState text={museumsErrorText(errorKind)} onRetry={retry} />}
      {status === 'ready' && museums.length === 0 && (
        <Empty title="Muziejų sąrašas tuščias">
          <p>Kol kas nėra nė vieno muziejaus.</p>
        </Empty>
      )}

      {status === 'ready' && museums.length > 0 && (
        <ul className="catalog">
          {museums.map((m) => (
            <li key={m.id} className="card">
              <Link to={`/muziejai/${m.id}`} className="card-img" tabIndex={-1} aria-hidden="true">
                {m.photo
                  ? <img src={m.photo.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" />
                  : <span className="card-noimg">Be laisvos nuotraukos</span>}
              </Link>
              <div className="card-body">
                <span className="tag tag-oddity">{m.place}</span>
                <h3 className="card-title"><Link to={`/muziejai/${m.id}`}>{m.name}</Link></h3>
                <p className="card-meta">{m.about}</p>
                {m.photo && (
                  <p className="card-credit">
                    Nuotr.: {m.photo.author} ·{' '}
                    {m.photo.licenseUrl
                      ? <a href={m.photo.licenseUrl} target="_blank" rel="noopener noreferrer">{m.photo.license}</a>
                      : m.photo.license}
                    {' · '}<a href={m.photo.link} target="_blank" rel="noopener noreferrer">Commons</a>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
