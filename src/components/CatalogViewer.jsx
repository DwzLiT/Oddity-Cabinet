import { useState } from 'react'
import Lightbox from './Lightbox.jsx'
import FallbackImg from './FallbackImg.jsx'
import ExhibitInfo, { CannotShow, Thumbs } from './ExhibitInfo.jsx'
import RelatedExhibits from './RelatedExhibits.jsx'
import { Empty, ErrorState, Loading } from './Status.jsx'
import { exhibitErrorText, useExhibit } from '../lib/useExhibit.js'

// The catalog's exhibit viewer: one window with the big picture, its small previews and the
// ← / → buttons under it, and everything about the exhibit next to it (scrolls when long).
// ← / → go to the previous / next exhibit of this catalog page.
// Under the information: "Susiję eksponatai". Opening one shows it in this same window
// (a side path from the catalog card); ← / → always return to the catalog's own order.
// cards: the catalog cards ({ source, external_id, title, image_url }).
// searchHint: what the visitor searched in the catalog (helps find similar exhibits).
export default function CatalogViewer({ cards, index, onClose, onIndex, searchHint = '' }) {
  const card = index !== null ? cards[index] : null
  const cardKey = card ? `${card.source}:${card.external_id}` : ''

  // The side path through related exhibits, started from this catalog card. Another card
  // (← / →, or reopening) starts with no path.
  const [path, setPath] = useState({ for: '', steps: [] })
  const steps = path.for === cardKey ? path.steps : []
  const cardStep = card ? { source: card.source, id: String(card.external_id), title: card.title, image_url: card.image_url } : null
  const target = steps.length ? steps[steps.length - 1] : cardStep

  // Nothing is loaded while the viewer is closed (an unknown source loads nothing).
  const { item, status, errorKind, retryIn, retryNow, description, canShow } = useExhibit(target?.source, target?.id)

  // Which picture of the exhibit is big; a new exhibit starts with its main picture.
  const key = target ? `${target.source}:${target.id}` : ''
  const [shownFor, setShownFor] = useState({ key: '', index: 0 })
  const shown = shownFor.key === key ? shownFor.index : 0
  const pictures = canShow ? item.pictures : []
  const picture = pictures[shown] || pictures[0] || null

  const items = cards.map((c) => ({ id: `${c.source}:${c.external_id}`, title: c.title, thumb: c.image_url, large: c.image_url }))

  // trail = the steps before the shown exhibit (catalog card, then related ones opened): not shown,
  // only used so already seen exhibits aren't suggested again.
  const trail = cardStep ? [cardStep, ...steps].slice(0, -1) : []
  const openRelated = (step) => setPath({ for: cardKey, steps: [...steps, step].slice(-15) })

  return (
    <Lightbox items={items} index={index} onClose={onClose} onIndex={onIndex} scrollKey={key}
      label="Eksponatas" prevText="← Ankstesnis" nextText="Kitas →"
      renderMedia={() => (
        // The small picture (already loaded) is shown at once and while the exhibit loads; the
        // bigger file replaces it when it arrives. Extra views have no small picture to fall back on.
        <FallbackImg alt={item?.alt || target.title}
          srcs={picture ? [picture.view, picture.small, shown === 0 ? target.image_url : null] : [target.image_url]} />
      )}
      renderBelow={() => (
        <Thumbs pictures={pictures} shown={shown} onShow={(i) => setShownFor({ key, index: i })} />
      )}
      renderInfo={() => {
        if (status === 'loading') {
          return (
            <>
              <h2 className="exhibit-h1">{target.title}</h2>
              <Loading text="Atrakinama vitrina…" />
            </>
          )
        }
        if (status === 'error') return <ErrorState text={exhibitErrorText(target.source, errorKind, retryIn)} onRetry={retryNow} />
        if (status === 'missing') {
          return (
            <Empty title="Tokio eksponato nebėra">
              <p>Galbūt muziejus jį pašalino iš savo kolekcijos.</p>
            </Empty>
          )
        }
        if (!canShow) return <CannotShow item={item} />
        return (
          <>
            <ExhibitInfo item={item} description={description} inViewer picture={picture} searchHint={searchHint} />
            <RelatedExhibits item={item} searchHint={searchHint} compact
              trail={trail} onOpen={openRelated} onStart={() => setPath({ for: cardKey, steps: [] })} />
          </>
        )
      }}
    />
  )
}
