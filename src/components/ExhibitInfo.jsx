import { useState } from 'react'
import { Empty } from './Status.jsx'
import SaveToHall from './SaveToHall.jsx'
import RarityRating from './RarityRating.jsx'
import { useDescriptionTranslation } from '../lib/translate.js'

const CC0_URL = 'https://creativecommons.org/publicdomain/zero/1.0/'

// Everything we know about the exhibit: description, facts, sources and licenses.
// Shown on the exhibit page and in the catalog's photo viewer (inViewer: h2, not h1).
// picture: the picture shown in the viewer, for the "open the original" link.
// searchHint: the catalog search the visitor came from, for "similar exhibits" (optional).
export default function ExhibitInfo({ item, description, inViewer = false, picture = null, searchHint = '' }) {
  const Heading = inViewer ? 'h2' : 'h1'
  // "Versti į lietuvių": the description in Lithuanian (see lib/translate.js).
  const tr = useDescriptionTranslation(item, description)
  const translated = tr.status === 'on' ? tr.data : null
  const wikiBlocks = translated?.wiki || (description.status === 'ready' ? description.data : null)
  return (
    <>
      <span className="tag tag-oddity">Keistenybė</span>
      {item.isHighlight && <span className="badge">Muziejaus šedevras</span>}
      <Heading className="exhibit-h1">{item.title}</Heading>
      <p className="exhibit-sub">{[item.objectName, item.date].filter(Boolean).join(' · ')}</p>

      {tr.canTranslate && <TranslateBar tr={tr} />}

      {description.status === 'curator'
        ? (translated?.curator
          ? <CuratorText {...translated.curator} lang="lt" machine />
          : <CuratorText title={item.curatorTitle} paragraphs={item.curatorText} funFact={item.funFact} />)
        : <Description state={translated?.wiki ? { status: 'ready', data: translated.wiki } : description}
          sourceUrl={item.source_url} sourceName={item.sourceName} />}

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

      <RarityRating key={`rating-${item.source}:${item.external_id}`} item={item} />

      {/* key: a new exhibit in the viewer starts with an empty form */}
      <SaveToHall key={`${item.source}:${item.external_id}`} item={item} searchHint={searchHint} />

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
        {wikiBlocks && <WikipediaCredit blocks={wikiBlocks} />}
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
        <p className="credit-note">
          {!translated && 'Tekstai rodomi originalo kalba (anglų).'}
          {translated?.curator && 'Aprašymas išverstas mašininiu būdu (Microsoft Azure Translator) ir gali būti netikslus. Kiti tekstai – originalo kalba (anglų).'}
          {translated?.wiki && (translated.wiki.some((d) => d.machine)
            ? 'Aprašymas išverstas mašininiu būdu (Microsoft Azure Translator) ir gali būti netikslus. Kiti tekstai – originalo kalba (anglų).'
            : 'Aprašymas iš lietuviškos Wikipedia. Kiti tekstai – originalo kalba (anglų).')}
        </p>
      </div>
      {picture && picture.large !== picture.view && (
        <p className="credit-note">
          <a href={picture.large} target="_blank" rel="noopener noreferrer">Atidaryti originalo dydžio nuotrauką</a>
          {' '}(gali būti didelis failas).
        </p>
      )}
    </>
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
      <p className="desc-text" lang={d.lt || d.machine ? 'lt' : 'en'}>{d.text}</p>
      <p className="desc-credit">
        {d.lt ? (
          <>Šaltinis: <a href={d.lt.url} target="_blank" rel="noopener noreferrer">lietuviška Wikipedia, „{d.lt.title}“</a></>
        ) : d.machine ? (
          <>Mašininis vertimas iš anglų k. (Microsoft Azure Translator). Originalas:{' '}
            <a href={d.url} target="_blank" rel="noopener noreferrer">Wikipedia, „{d.title}“</a></>
        ) : (
          <>Šaltinis: <a href={d.url} target="_blank" rel="noopener noreferrer">Wikipedia, „{d.title}“</a></>
        )}
      </p>
    </section>
  ))
}

// The museum's own curator text (CMA). Plain text paragraphs; the license is named in the credits box.
// lang="lt" + machine: the machine translated version (lib/translate.js).
function CuratorText({ title, paragraphs, funFact, lang = 'en', machine = false }) {
  return (
    <section className="desc" aria-label="Aprašymas">
      <h2 className="info-title">{title || 'Muziejaus kuratorių aprašymas'}</h2>
      {paragraphs.map((text, i) => <p key={i} className="desc-text" lang={lang}>{text}</p>)}
      {funFact && (
        <p className="desc-fact"><strong>Ar žinojote?</strong> <span lang={lang}>{funFact}</span></p>
      )}
      {machine && <p className="desc-credit">Mašininis vertimas iš anglų k. (Microsoft Azure Translator).</p>}
    </section>
  )
}

// "Versti į lietuvių" / "Rodyti originalą" above the description.
function TranslateBar({ tr }) {
  return (
    <div className="translate-bar">
      {tr.status === 'off' && (
        <button type="button" className="btn btn-ghost btn-small" onClick={tr.translate}>Versti į lietuvių</button>
      )}
      {tr.status === 'loading' && <span className="desc-loading" role="status">Verčiama į lietuvių kalbą…</span>}
      {tr.status === 'on' && (
        <button type="button" className="btn btn-ghost btn-small" onClick={tr.showOriginal}>Rodyti originalą (anglų k.)</button>
      )}
      {tr.status === 'error' && (
        <p className="msg msg-error" role="alert">
          {tr.errorKind === 'limit'
            ? 'Šį mėnesį nemokamas vertimų limitas baigėsi. Tekstas rodomas anglų kalba.'
            : 'Nepavyko išversti. '}
          {tr.errorKind !== 'limit' && <button type="button" className="link-btn" onClick={tr.translate}>Bandyti dar kartą</button>}
        </p>
      )}
    </div>
  )
}

// CC BY-SA requires naming the license; it's shown once, in the credits box at the bottom.
function WikipediaCredit({ blocks }) {
  if (!blocks?.length) return null
  return (
    <p>
      Aprašymų tekstai: Wikipedia ({blocks.map((d, i) => (
        // A Lithuanian Wikipedia article ("Versti į lietuvių") is credited instead of the English one.
        <span key={d.title}>{i > 0 && ', '}<a href={d.lt?.url || d.url} target="_blank" rel="noopener noreferrer">
          „{d.lt?.title || d.title}“{d.lt && ' (lt)'}</a></span>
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

// Small pictures under the big one; a click makes that picture big.
// A preview whose file the museum server does not deliver is hidden (it would be an empty box),
// except the one being shown, so the visitor still sees which picture is selected.
export function Thumbs({ pictures, shown, onShow }) {
  const [broken, setBroken] = useState(() => new Set())
  if (pictures.length < 2) return null
  return (
    <ul className="thumbs" aria-label="Kitos nuotraukos">
      {pictures.map((pic, i) => (broken.has(pic.small) && i !== shown ? null : (
        <li key={pic.small}>
          <button type="button" className={`thumb${i === shown ? ' active' : ''}`}
            aria-label={`Nuotrauka ${i + 1}`} aria-pressed={i === shown} onClick={() => onShow(i)}>
            <img src={pic.small} alt="" loading="lazy" referrerPolicy="no-referrer"
              onError={() => setBroken((b) => new Set(b).add(pic.small))} />
          </button>
        </li>
      )))}
    </ul>
  )
}

export function CannotShow({ item }) {
  return (
    <Empty title="Šio eksponato parodyti negalime">
      <p>
        „{item.title}“ neturi nuotraukos su tinkama licencija (viešasis domenas, CC0, CC BY ar CC BY-SA),
        todėl pagal mūsų taisykles jo nerodome.
        Jį galite pamatyti <a href={item.source_url} target="_blank" rel="noopener noreferrer">šaltinio svetainėje</a>.
      </p>
    </Empty>
  )
}
