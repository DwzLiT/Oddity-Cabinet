import { useEffect, useRef } from 'react'

// Photo viewer on our own page: a big picture with its information next to it.
// Built on the browser's <dialog>: it keeps keyboard focus inside, Esc closes it and the page
// behind can't be clicked. ← / → (keys or buttons) go to the previous / next item;
// a click on the dark background closes it.
//
// Layout: left column = picture, then (always visible under it) small previews and the
// ← / → buttons; right column = information, which scrolls when it is long.
//
// items:      [{ id, title, thumb, large }] (what ← / → walk through)
// renderMedia(item, index)  optional: the picture (default: item.large)
// renderBelow(item, index)  optional: small previews under the picture
// renderInfo(item, index)   optional: the information column (default: Commons photo credits)
// label, prevText, nextText: words for what is shown ("Eksponatas", "← Ankstesnis"…)
export default function Lightbox({ items, index, onClose, onIndex, renderMedia, renderBelow, renderInfo,
  label = 'Nuotrauka', prevText = '← Ankstesnė', nextText = 'Kita →', scrollKey = '' }) {
  const dialog = useRef(null)
  const info = useRef(null)
  const open = index !== null && index >= 0 && index < items.length
  const item = open ? items[index] : null
  const count = items.length
  const go = (step) => onIndex((index + step + count) % count)

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  // A new item starts with its information scrolled to the top. scrollKey: the caller can say
  // that something else is shown now (e.g. a related exhibit opened in the same window).
  useEffect(() => {
    if (info.current) info.current.scrollTop = 0
  }, [index, scrollKey])

  useEffect(() => {
    if (!open || count < 2) return
    function onKey(e) {
      if (e.key === 'ArrowRight') onIndex((index + 1) % count)
      if (e.key === 'ArrowLeft') onIndex((index - 1 + count) % count)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, index, count, onIndex])

  return (
    // onClose fires for Esc too, so our state always matches the dialog.
    <dialog ref={dialog} className="lightbox" aria-label={item ? `${label}: ${item.title}` : label}
      onClose={onClose} onClick={(e) => { if (e.target === dialog.current) onClose() }}>
      {item && (
        <div className="lightbox-inner">
          <div className="lightbox-media-col">
            <figure className="lightbox-media">
              {renderMedia
                ? renderMedia(item, index)
                : <img key={item.id} src={item.large || item.thumb} alt={item.title} referrerPolicy="no-referrer" />}
            </figure>
            {renderBelow && renderBelow(item, index)}
            {count > 1 && (
              <div className="lightbox-nav">
                <button type="button" className="btn btn-ghost" onClick={() => go(-1)}>{prevText}</button>
                <span className="lightbox-count">{index + 1} iš {count}</span>
                <button type="button" className="btn btn-ghost" onClick={() => go(1)}>{nextText}</button>
              </div>
            )}
          </div>

          <aside className="lightbox-info" ref={info}>
            {renderInfo ? renderInfo(item, index) : <CommonsInfo photo={item} />}
          </aside>

          <button type="button" className="lightbox-close" onClick={onClose} aria-label="Uždaryti">×</button>
        </div>
      )}
    </dialog>
  )
}

// Credits of one Wikimedia Commons photo (museum pages).
function CommonsInfo({ photo }) {
  return (
    <>
      <h2 className="lightbox-title" lang="en">{photo.title}</h2>
      {photo.description && photo.description !== photo.title && (
        <p className="desc-text" lang="en">{photo.description}</p>
      )}
      <dl className="facts">
        <dt>Autorius</dt>
        <dd>{photo.author}</dd>
        {photo.date && (<><dt>Data</dt><dd>{photo.date}</dd></>)}
        <dt>Licencija</dt>
        <dd>
          {photo.licenseUrl
            ? <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a>
            : photo.license}
        </dd>
        <dt>Šaltinis</dt>
        <dd><a href={photo.link} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></dd>
      </dl>
      <p className="credit-note">
        Nuotrauką galima naudoti tik nurodant autorių ir licenciją (viešojo domeno nuotraukoms – šaltinį).
      </p>
    </>
  )
}
