import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { categoryLabel, findIllusion } from '../illusions/list.js'
import { ILLUSION_VIEWS } from '../illusions/index.js'
import { loadCommonsFiles } from '../sources/museums.js'
import { Empty } from '../components/Status.jsx'
import SaveToHall from '../components/SaveToHall.jsx'
import RarityRating from '../components/RarityRating.jsx'
import RelatedExhibits from '../components/RelatedExhibits.jsx'

// One interactive illusion: the drawing, the task, why it works, the classic picture and saving.
export default function IllusionPage() {
  const { id } = useParams()
  // "Atrasti" opens random illusions with state.back, so "Atgal" returns there.
  const location = useLocation()
  const back = location.state?.back || { to: '/iliuzijos', label: 'Atgal į iliuzijas' }
  const illusion = findIllusion(id)
  const View = illusion ? ILLUSION_VIEWS[illusion.id] : null

  // The classic picture from Wikimedia Commons (also the picture saved to the hall).
  const [photo, setPhoto] = useState({ for: '', status: 'loading', data: null })
  const [reloadKey, setReloadKey] = useState(0)
  const retry = useCallback(() => setReloadKey((k) => k + 1), [])

  useEffect(() => {
    if (!illusion) return
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhoto({ for: illusion.id, status: 'loading', data: null })
    loadCommonsFiles([illusion.commons], { signal: controller.signal })
      .then((map) => setPhoto({ for: illusion.id, status: 'ready', data: map.get(illusion.commons) || null }))
      .catch((err) => {
        if (controller.signal.aborted) return
        console.warn('Classic picture skipped:', err)
        setPhoto({ for: illusion.id, status: 'error', data: null })
      })
    return () => controller.abort()
  }, [illusion, reloadKey])

  if (!illusion || !View) {
    return (
      <section>
        <Link to="/iliuzijos" className="back-link">← Atgal į iliuzijas</Link>
        <Empty title="Tokios iliuzijos nėra">
          <p>Galbūt nuoroda neteisinga.</p>
          <Link to="/iliuzijos" className="btn btn-ghost">Į iliuzijų sąrašą</Link>
        </Empty>
      </section>
    )
  }

  const current = photo.for === illusion.id ? photo : { status: 'loading', data: null }
  const pic = current.data
  // Snapshot for museum_items. source "local" = made in this project; the picture and its
  // license/author are the classic Commons picture, so the email can show it with credit.
  const item = {
    type: 'illusion',
    source: 'local',
    external_id: illusion.id,
    title: illusion.title,
    // Without a Commons picture we use our own drawing (full address, so the e-mail can load it).
    image_url: pic?.thumb || (illusion.image ? window.location.origin + illusion.image : null),
    source_url: pic?.link || null,
    license: pic?.license || null,
    creator: pic?.author || (illusion.image ? 'Oddity Cabinet' : null),
  }

  return (
    <section>
      <Link to={back.to} className="back-link">← {back.label}</Link>
      <p className="eyebrow">{categoryLabel(illusion.category)}{illusion.lt ? ' · Lietuvos motyvai' : ''}</p>
      <h1>{illusion.title}</h1>
      <p className="lead">{illusion.task}</p>

      <div className="ill-layout">
        <div className="ill-main">
          <View key={illusion.id} />
        </div>

        <aside className="ill-side">
          <h2 className="info-title">Kodėl taip nutinka?</h2>
          {illusion.why.map((t, i) => <p key={i} className="desc-text">{t}</p>)}
          <p className="desc-credit">
            Iliuziją aprašė {illusion.author}, {illusion.year} m. Interaktyvi versija nupiešta šiam projektui.
          </p>

          {illusion.commons && <h2 className="info-title">Iš Wikimedia Commons</h2>}
          {illusion.commons && current.status === 'loading' && <p className="desc-loading">Kraunama iš Wikimedia Commons…</p>}
          {illusion.commons && current.status === 'error' && (
            <p className="search-note" role="status">
              Nepavyko įkelti iš Wikimedia Commons.{' '}
              <button type="button" className="link-btn" onClick={retry}>Bandyti dar kartą</button>
            </p>
          )}
          {illusion.commons && current.status === 'ready' && !pic && (
            <p className="search-note">Šio vaizdo licencija neleidžia jo rodyti, todėl jo nerodome.</p>
          )}
          {pic && (
            <figure className="ill-classic">
              <a href={pic.link} target="_blank" rel="noopener noreferrer">
                <img src={pic.thumb} alt={`Klasikinė iliuzija: ${illusion.title}`} referrerPolicy="no-referrer" />
              </a>
              <figcaption className="card-credit">
                {pic.author} ·{' '}
                {pic.licenseUrl
                  ? <a href={pic.licenseUrl} target="_blank" rel="noopener noreferrer">{pic.license}</a>
                  : pic.license}
                {' · '}<a href={pic.link} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>
              </figcaption>
            </figure>
          )}

          <RarityRating key={illusion.id} item={item} />
          {current.status !== 'loading' && <SaveToHall item={item} />}
        </aside>
      </div>
      <RelatedExhibits item={item} />
    </section>
  )
}
