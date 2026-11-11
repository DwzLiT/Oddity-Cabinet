import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { findMuseum, loadMuseum, museumsErrorText } from '../sources/museums.js'
import { Empty, ErrorState, Loading } from '../components/Status.jsx'

// One museum: Wikipedia introduction + visitors' Commons photos, each with author and license.
export default function MuseumPage() {
  const { id } = useParams()
  const known = Boolean(findMuseum(id))
  const [museum, setMuseum] = useState(null)
  const [loadStatus, setStatus] = useState('loading') // loading | error | ready
  // An unknown address is "missing" at once, without asking any API.
  const status = known ? loadStatus : 'missing'
  const [errorKind, setErrorKind] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const retry = useCallback(() => setReloadKey((k) => k + 1), [])

  useEffect(() => {
    if (!known) return
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus('loading')
    loadMuseum(id, { signal: controller.signal })
      .then((data) => {
        setMuseum(data)
        setStatus('ready')
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        console.error(err)
        setErrorKind(err.kind || 'server')
        setStatus('error')
      })
    return () => controller.abort()
  }, [id, known, reloadKey])

  return (
    <section>
      <Link to="/muziejai" className="back-link">← Atgal į muziejus</Link>

      {status === 'loading' && <Loading text="Uždegamos žvakės kriptoje…" />}
      {status === 'error' && <ErrorState text={museumsErrorText(errorKind)} onRetry={retry} />}
      {status === 'missing' && (
        <Empty title="Tokio muziejaus sąraše nėra">
          <p>Galbūt nuoroda neteisinga.</p>
          <Link to="/muziejai" className="btn btn-ghost">Į muziejų sąrašą</Link>
        </Empty>
      )}

      {status === 'ready' && museum && (
        <>
          <p className="eyebrow">{museum.place}</p>
          <h1>{museum.name}</h1>
          <p className="lead">{museum.about}</p>

          {museum.wiki && (
            <section className="desc museum-wiki" aria-label="Aprašymas">
              <h2 className="info-title">Apie muziejų</h2>
              {museum.wiki.paragraphs.map((t, i) => <p key={i} className="desc-text" lang="en">{t}</p>)}
              <p className="desc-credit">
                Šaltinis: <a href={museum.wiki.url} target="_blank" rel="noopener noreferrer">Wikipedia, „{museum.wiki.title}“</a>,
                licencija <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.lt" target="_blank"
                  rel="noopener noreferrer">CC BY-SA 4.0</a>. Tekstas originalo kalba (anglų).
              </p>
            </section>
          )}

          <h2 className="info-title">Lankytojų nuotraukos</h2>
          {museum.photos.length === 0 ? (
            <Empty title="Laisvos licencijos nuotraukų nėra">
              <p>
                Wikimedia Commons neturi šio muziejaus eksponatų nuotraukų, kurias galėtume rodyti
                (viešasis domenas, CC0, CC BY ar CC BY-SA). Muziejaus svetainės nuotraukų neimame, nes jos saugomos autorių teisių.
              </p>
            </Empty>
          ) : (
            <>
              <p className="search-note">
                {museum.photos.length} nuotraukos iš Wikimedia Commons. Paspaudus atsidaro nuotraukos puslapis su visa informacija.
              </p>
              <ul className="catalog">
                {museum.photos.map((p) => (
                  <li key={p.id} className="card">
                    <a href={p.link} target="_blank" rel="noopener noreferrer" className="card-img" title="Atidaryti Wikimedia Commons">
                      <img src={p.thumb} alt={p.title} loading="lazy" referrerPolicy="no-referrer" />
                    </a>
                    <div className="card-body">
                      <p className="card-meta" lang="en">{p.title}</p>
                      <p className="card-credit">
                        Nuotr.: {p.author} ·{' '}
                        {p.licenseUrl
                          ? <a href={p.licenseUrl} target="_blank" rel="noopener noreferrer">{p.license}</a>
                          : p.license}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  )
}
