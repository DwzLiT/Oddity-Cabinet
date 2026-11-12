import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CATEGORIES, ILLUSIONS, categoryLabel } from '../illusions/list.js'
import { loadCommonsFiles } from '../sources/museums.js'
import { Empty } from '../components/Status.jsx'

// Salė III "Patikrink savo akis": the list of interactive illusions.
// The illusions are ours (drawn in code), so the list itself never fails to load. Only the classic
// pictures on the cards come from Wikimedia Commons; without them the cards still work.
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export default function Illusions() {
  const [params, setParams] = useSearchParams()
  const category = params.get('k') || ''
  const query = params.get('q') || ''
  const onlyLt = params.get('lt') === '1'
  const [photos, setPhotos] = useState(new Map())
  const [photoStatus, setPhotoStatus] = useState('loading') // loading | error | ready
  const [reloadKey, setReloadKey] = useState(0)
  const retry = useCallback(() => setReloadKey((k) => k + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhotoStatus('loading')
    loadCommonsFiles(ILLUSIONS.map((i) => i.commons), { signal: controller.signal, width: 480 })
      .then((map) => { setPhotos(map); setPhotoStatus('ready') })
      .catch((err) => {
        if (controller.signal.aborted) return
        console.warn('Illusion pictures skipped:', err)
        setPhotoStatus('error')
      })
    return () => controller.abort()
  }, [reloadKey])

  const shown = useMemo(() => {
    const q = norm(query.trim())
    return ILLUSIONS.filter((i) => (!category || i.category === category) && (!onlyLt || i.lt)
      && (!q || norm(`${i.title} ${i.short} ${i.author}`).includes(q)))
  }, [category, query, onlyLt])

  function update(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  return (
    <section>
      <p className="eyebrow">Salė III</p>
      <h1>Patikrink savo akis</h1>
      <p className="lead">
        Interaktyvios optinės iliuzijos, dalis jų – su Lietuvos motyvais. Kiekvieną gali pakeisti pats, o mygtukas „Rodyti tiesą“ parodo,
        kaip tavo smegenys apsigavo ir kodėl.
      </p>

      <div className="catalog-controls">
        <div className="chips" role="group" aria-label="Iliuzijų rūšis">
          <button type="button" className={`chip ${!category ? 'active' : ''}`} aria-pressed={!category}
            onClick={() => update('k', '')}>Visos</button>
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" className={`chip ${category === c.id ? 'active' : ''}`}
              aria-pressed={category === c.id} onClick={() => update('k', c.id)}>{c.label}</button>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" checked={onlyLt} onChange={(e) => update('lt', e.target.checked ? '1' : '')} />
          Tik su Lietuvos motyvais
        </label>
        <div className="search">
          <input type="search" placeholder="Ieškoti iliuzijos, pvz. „linijos“" aria-label="Ieškoti iliuzijos"
            value={query} maxLength={60} onChange={(e) => update('q', e.target.value)} />
        </div>
        {photoStatus === 'error' && (
          <p className="search-note" role="status">
            Klasikinių vaizdų iš Wikimedia Commons įkelti nepavyko, bet iliuzijos veikia.{' '}
            <button type="button" className="link-btn" onClick={retry}>Bandyti dar kartą</button>
          </p>
        )}
      </div>

      {shown.length === 0 ? (
        <Empty title="Tokių iliuzijų neradome">
          <p>Pabandyk kitą žodį arba rodyk visas iliuzijas.</p>
          <button type="button" className="btn btn-ghost" onClick={() => setParams({}, { replace: true })}>Rodyti visas</button>
        </Empty>
      ) : (
        <ul className="catalog">
          {shown.map((ill) => {
            const photo = photos.get(ill.commons)
            return (
              <li key={ill.id} className="card">
                <Link to={`/iliuzijos/${ill.id}`} className="card-img card-img-light" tabIndex={-1} aria-hidden="true">
                  {photo
                    ? <img src={photo.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    : ill.image
                    ? <img src={ill.image} alt="" loading="lazy" />
                    : <span className="card-noimg">{photoStatus === 'loading' ? 'Kraunama…' : ill.title}</span>}
                </Link>
                <div className="card-body">
                  <span className="tag tag-illusion">
                    {categoryLabel(ill.category)}{ill.lt && <span className="tag-lt"> · Lietuvos motyvai</span>}
                  </span>
                  <h3 className="card-title"><Link to={`/iliuzijos/${ill.id}`}>{ill.title}</Link></h3>
                  <p className="card-meta">{ill.short}</p>
                  {!photo && ill.image && <p className="card-credit">Piešinys: Oddity Cabinet</p>}
                  {photo && (
                    <p className="card-credit">
                      Vaizdas: {photo.author} ·{' '}
                      {photo.licenseUrl
                        ? <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a>
                        : photo.license}
                      {' · '}<a href={photo.link} target="_blank" rel="noopener noreferrer">Commons</a>
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
