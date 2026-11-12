import { useState } from 'react'
import Lightbox from './Lightbox.jsx'
import FallbackImg from './FallbackImg.jsx'
import ExhibitInfo, { CannotShow, Thumbs } from './ExhibitInfo.jsx'
import { Empty, ErrorState, Loading } from './Status.jsx'
import { exhibitErrorText, useExhibit } from '../lib/useExhibit.js'

// The catalog's exhibit viewer: one window with the big picture, its small previews and the
// ← / → buttons under it, and everything about the exhibit next to it (scrolls when long).
// ← / → go to the previous / next exhibit of this catalog page.
// cards: the catalog cards ({ source, external_id, title, image_url }).
// searchHint: what the visitor searched in the catalog (helps find "similar exhibits" on save).
export default function CatalogViewer({ cards, index, onClose, onIndex, searchHint = '' }) {
  const card = index !== null ? cards[index] : null
  // Nothing is loaded while the viewer is closed (an unknown source loads nothing).
  const { item, status, errorKind, retryIn, retryNow, description, canShow } = useExhibit(card?.source, card?.external_id)

  // Which picture of the exhibit is big; a new exhibit starts with its main picture.
  const key = card ? `${card.source}:${card.external_id}` : ''
  const [shownFor, setShownFor] = useState({ key: '', index: 0 })
  const shown = shownFor.key === key ? shownFor.index : 0
  const pictures = canShow ? item.pictures : []
  const picture = pictures[shown] || pictures[0] || null

  const items = cards.map((c) => ({ id: `${c.source}:${c.external_id}`, title: c.title, thumb: c.image_url, large: c.image_url }))

  return (
    <Lightbox items={items} index={index} onClose={onClose} onIndex={onIndex}
      label="Eksponatas" prevText="← Ankstesnis" nextText="Kitas →"
      renderMedia={(it) => (
        // The catalog picture (already loaded) is shown at once and while the exhibit loads; the
        // bigger file replaces it when it arrives. Extra views have no catalog picture to fall back on.
        <FallbackImg alt={item?.alt || it.title}
          srcs={picture ? [picture.view, picture.small, shown === 0 ? it.thumb : null] : [it.thumb]} />
      )}
      renderBelow={() => (
        <Thumbs pictures={pictures} shown={shown} onShow={(i) => setShownFor({ key, index: i })} />
      )}
      renderInfo={(it) => {
        if (status === 'loading') {
          return (
            <>
              <h2 className="exhibit-h1">{it.title}</h2>
              <Loading text="Atrakinama vitrina…" />
            </>
          )
        }
        if (status === 'error') return <ErrorState text={exhibitErrorText(card.source, errorKind, retryIn)} onRetry={retryNow} />
        if (status === 'missing') {
          return (
            <Empty title="Tokio eksponato nebėra">
              <p>Galbūt muziejus jį pašalino iš savo kolekcijos.</p>
            </Empty>
          )
        }
        if (!canShow) return <CannotShow item={item} />
        return <ExhibitInfo item={item} description={description} inViewer picture={picture} searchHint={searchHint} />
      }}
    />
  )
}
