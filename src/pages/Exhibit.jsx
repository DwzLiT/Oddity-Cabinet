import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { exhibitErrorText, useExhibit } from '../lib/useExhibit.js'
import { Empty, ErrorState, Loading } from '../components/Status.jsx'
import ExhibitInfo, { CannotShow, Thumbs } from '../components/ExhibitInfo.jsx'
import FallbackImg from '../components/FallbackImg.jsx'
import RelatedExhibits from '../components/RelatedExhibits.jsx'

// The exhibit's own page, for direct links (the catalog itself opens exhibits in its photo viewer).
// `search` is used when the visitor opened the link directly (not from the catalog).
const BACK = {
  met: { to: '/keistenybes', search: '?src=met', label: 'Atgal į keistenybes' },
  cma: { to: '/keistenybes', search: '', label: 'Atgal į keistenybes' },
  wellcome: { to: '/keistenybes', search: '?src=wellcome', label: 'Atgal į keistenybes' },
  inat: { to: '/keistenybes', search: '?src=inat', label: 'Atgal į keistenybes' },
}

export default function Exhibit() {
  const { source, id } = useParams()
  const location = useLocation()
  // The catalog passes its own address (filters + page), so "Atgal" returns to the same spot.
  // Another page can say where "Atgal" goes (e.g. "Atrasti": state.back = { to, label }).
  const back = location.state?.back || BACK[source] || { to: '/', label: 'Į pradžią' }
  const backTo = back.to + (location.state?.fromSearch ?? back.search ?? '')

  const { item, status, errorKind, retryIn, retryNow, description, canShow } = useExhibit(source, id)
  // Which picture is big: 0 = main, 1.. = extra. Remembered per exhibit, so a new one starts at 0.
  const [shownFor, setShownFor] = useState({ key: '', index: 0 })
  const key = `${source}:${id}`
  const shown = shownFor.key === key ? shownFor.index : 0

  // What the visitor searched in the catalog: helps find similar exhibits.
  const searchHint = new URLSearchParams(location.state?.fromSearch || '').get('q') || ''

  const pictures = canShow ? item.pictures : []
  const big = pictures[shown] || pictures[0]

  return (
    <section>
      <Link to={backTo} className="back-link">← {back.label}</Link>

      {status === 'loading' && <Loading text="Atrakinama vitrina…" />}
      {status === 'error' && <ErrorState text={exhibitErrorText(source, errorKind, retryIn)} onRetry={retryNow} />}
      {status === 'missing' && (
        <Empty title="Tokio eksponato nėra">
          <p>Galbūt muziejus jį pašalino iš savo kolekcijos arba nuoroda neteisinga.</p>
          <Link to={back.to} className="btn btn-ghost">{back.label}</Link>
        </Empty>
      )}
      {status === 'ready' && !canShow && <CannotShow item={item} />}

      {canShow && (
        <article className="exhibit-page">
          <div className="exhibit-media">
            <a href={big.large} target="_blank" rel="noopener noreferrer" className="exhibit-main"
              title="Atidaryti didelę nuotrauką naujame skirtuke">
              <FallbackImg srcs={[big.small, shown === 0 ? item.image_url : null]} alt={item.alt || item.title} />
            </a>
            <Thumbs pictures={pictures} shown={shown} onShow={(i) => setShownFor({ key, index: i })} />
            <p className="media-note">Paspauskite nuotrauką, kad atidarytumėte didelę versiją.</p>
          </div>

          <div className="exhibit-info">
            <ExhibitInfo item={item} description={description} searchHint={searchHint} />
          </div>
        </article>
      )}
      {canShow && <RelatedExhibits item={item} searchHint={searchHint} />}
    </section>
  )
}
