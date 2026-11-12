// "Makabriški muziejai": real museums of medical and macabre oddities.
// These museums have no open APIs, and their own photos are copyrighted, so we NEVER take
// pictures from their websites. Instead:
//  - text: the museum's English Wikipedia article (CC BY-SA 4.0, credited with a link);
//  - pictures: Wikimedia Commons photos taken by visitors, from the museum's Commons category.
//    Every photo's license is checked here: only public domain, CC0, CC BY and CC BY-SA.
//    "NC" (non-commercial), "ND" (no changes) and unknown licenses are never shown.
// Wikimedia limits fast bursts of requests (HTTP 429), so: the list page costs 2 requests,
// a museum page 2–3, sent one after another and cached for the whole tab.
//
// Left out on purpose (not suitable for a school project): Museum of Death, the Phallological
// Museum, torture museums.

import { createApiClient } from '../lib/apiClient.js'
import { htmlToParagraphs } from '../lib/htmlText.js'

const WIKI_API = 'https://en.wikipedia.org/w/api.php'
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php'
// Wikimedia asks browser apps to name themselves; a generic name, no personal data.
const headers = { 'Api-User-Agent': 'OddityCabinet/0.1 (student project)' }
const getJson = createApiClient('Wikimedia API', { cachePrefix: 'museums:v2:', timeoutMs: 15000, headers })

// wiki = English Wikipedia title (null = no article about the museum itself).
// cats = Commons categories with photos of the museum and its collection (checked 2026-11-11).
// about = our own short Lithuanian text.
export const MUSEUMS = [
  {
    id: 'mutter', name: 'Mütter Museum', place: 'Filadelfija, JAV', wiki: 'Mütter Museum', cats: ['Mütter Museum'],
    about: 'Medicinos istorijos muziejus: anatominiai preparatai, skeletai, ligų paveikti organai ir Alberto Einšteino smegenų pjūviai.',
  },
  {
    id: 'hunterian', name: 'Hunterian Museum', place: 'Londonas, Jungtinė Karalystė', wiki: 'Hunterian Museum, London',
    cats: ['Hunterian Museum, London', 'Collections of the Hunterian Museum, London'],
    about: 'XVIII a. chirurgo Johno Hunterio surinkti tūkstančiai anatominių preparatų Karališkajame chirurgų koledže.',
  },
  {
    id: 'palermo', name: 'Kapucinų katakombos', place: 'Palermas, Italija', wiki: 'Catacombe dei Cappuccini',
    cats: ['Capuchin catacombs (Palermo)'],
    about: 'Požeminės kapinės, kuriose ilsisi tūkstančiai mumifikuotų kūnų, apsirengusių savo laikų drabužiais.',
  },
  {
    id: 'guanajuato', name: 'Guanachuato mumijų muziejus', place: 'Guanachuatas, Meksika', wiki: 'Mummies of Guanajuato',
    cats: ['Museo de las Momias de Guanajuato', 'Guanajuato mummies'],
    about: 'Natūraliai mumifikuoti kūnai, XIX–XX a. iškasti iš miesto kapinių.',
  },
  {
    id: 'sedlec', name: 'Sedlec kaulinė', place: 'Kutna Hora, Čekija', wiki: 'Sedlec Ossuary',
    cats: ['Sedlec Ossuary', 'Sedlec Ossuary - Interior'],
    about: 'Koplyčia, papuošta dešimčių tūkstančių žmonių kaulais. Iš jų padarytas net sietynas ir herbas.',
  },
  {
    id: 'fragonard', name: 'Fragonard muziejus', place: 'Mezon Alforas, Prancūzija', wiki: "Musée Fragonard d'Alfort",
    cats: ['Musée Fragonard'],
    about: 'Veterinarijos mokyklos muziejus su XVIII a. Honoré Fragonard’o preparuotais žmonių ir gyvūnų kūnais be odos.',
  },
  {
    id: 'josephinum', name: 'Josephinum', place: 'Viena, Austrija', wiki: 'Josephinian Military Academy of Surgery',
    cats: ['Josephinum', 'Collections of the Josephinum'],
    about: 'Medicinos istorijos muziejus, garsus XVIII a. vaškinėmis anatominėmis figūromis iš Florencijos.',
  },
  {
    id: 'narrenturm', name: 'Narrenturm („Bepročių bokštas“)', place: 'Viena, Austrija', wiki: 'Narrenturm (asylum)',
    cats: ['Narrenturm', 'Pathological-anatomical collection in the Narrenturm'],
    about: 'Apvalus XVIII a. pastatas, buvusi psichiatrijos ligoninė. Dabar jame patologinės anatomijos kolekcija.',
  },
  {
    id: 'vrolik', name: 'Museum Vrolik', place: 'Amsterdamas, Nyderlandai', wiki: 'Museum Vrolik', cats: ['Museum Vrolik'],
    about: 'Gerardo ir Willemo Vrolikų anatomijos ir embriologijos kolekcija, ypač įgimtų raidos sutrikimų preparatai.',
  },
  {
    id: 'meguro', name: 'Meguro parazitologijos muziejus', place: 'Tokijas, Japonija', wiki: 'Meguro Parasitological Museum',
    cats: ['Meguro Parasitological Museum', 'Animals in the Meguro Parasitological Museum'],
    about: 'Vienintelis pasaulyje parazitams skirtas muziejus. Garsiausias eksponatas – 8,8 m kaspinuotis.',
  },
  {
    id: 'wynd', name: 'Viktor Wynd Museum', place: 'Londonas, Jungtinė Karalystė',
    wiki: 'The Viktor Wynd Museum of Curiosities, Fine Art & Natural History', cats: ['Viktor Wynd Museum'],
    about: 'Šiuolaikinis kuriozų kabinetas: kaukolės, preparuoti gyvūnai, keisti meno kūriniai ir gamtos retenybės.',
  },
  {
    id: 'cryptozoology', name: 'International Cryptozoology Museum', place: 'Portlandas, JAV', wiki: null,
    cats: ['International Cryptozoology Museum'],
    about: 'Muziejus apie gyvūnus, kurių egzistavimas neįrodytas: Didžiapėdį, Jetį, Lochneso pabaisą.',
  },
  {
    id: 'purgatorio', name: 'Skaistyklos sielų muziejus', place: 'Roma, Italija', wiki: 'Museo delle anime del Purgatorio', cats: [],
    about: 'Maža kolekcija bažnyčioje: daiktai, ant kurių esą liko „skaistyklos sielų“ degantys pirštų atspaudai.',
  },
]

export const findMuseum = (id) => MUSEUMS.find((m) => m.id === id) || null

// Only these licenses are shown. Commons gives a machine code like "cc-by-sa-4.0", "cc0" or "pd".
// The pattern lets through cc-by-<version> and cc-by-sa-<version> (also local versions like
// "cc-by-sa-3.0-rs"), so "cc-by-nc-…" and "cc-by-nd-…" can never match.
function isAllowedLicense(code) {
  const c = String(code || '').toLowerCase()
  return c === 'cc0' || c === 'pd' || /^cc-by(-sa)?-\d/.test(c)
}
const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
// Wikimedia's own picture servers only (thumbnails moved to thumb.wikimedia.org in 2026).
const PICTURE_HOSTS = ['https://upload.wikimedia.org/', 'https://thumb.wikimedia.org/']
const COMMONS_PAGE = 'https://commons.wikimedia.org/'

// Commons metadata is HTML (e.g. the author is a link). We keep plain text only.
const plain = (html) => htmlToParagraphs(String(html || '')).join(' ').slice(0, 600)
// Commons sometimes writes the author twice ("Unknown authorUnknown author"): keep one.
function authorText(meta) {
  const text = (plain(meta.Artist?.value) || plain(meta.Credit?.value)).replace(/^(.+?)\s*\1$/, '$1')
    // Commons' guess for files without an author tag: keep just the user name.
    .replace(/^No machine-readable author provided\.\s*(.+?)\s+assumed\b.*$/i, '$1')
  return !text || /^unknown( author)?$/i.test(text) ? 'nežinomas autorius' : text.slice(0, 200)
}

// One Commons file with imageinfo -> a photo we may show, or null.
// allowSvg: drawings (illusions) are often SVG; Commons then gives a PNG thumbnail of it.
function toPhoto(page, { allowSvg = false } = {}) {
  const info = page.imageinfo?.[0]
  const meta = info?.extmetadata || {}
  const okType = PICTURE_TYPES.includes(info?.mime) || (allowSvg && info?.mime === 'image/svg+xml')
  if (!info || !okType) return null
  if (!isAllowedLicense(meta.License?.value)) return null
  const thumb = info.thumburl || ''
  const link = info.descriptionurl || ''
  if (!PICTURE_HOSTS.some((h) => thumb.startsWith(h)) || !link.startsWith(COMMONS_PAGE)) return null
  // A bigger picture for the viewer: Wikimedia's 1280 px step, or the original if it is smaller.
  // (Originals can be 10+ MB, so we never load a big original.)
  const original = info.url || ''
  const large = info.width > 0 && info.width <= 1280 && PICTURE_HOSTS.some((h) => original.startsWith(h))
    ? original
    : thumb.replace(/\/\d+px-/, '/1280px-')
  const fileName = (page.title || '').replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' ')
  const licenseUrl = String(meta.LicenseUrl?.value || '')
  return {
    id: String(page.pageid),
    title: (plain(meta.ObjectName?.value) || fileName).slice(0, 200),
    thumb,
    large,
    width: info.width || 0,
    height: info.height || 0,
    link,
    description: plain(meta.ImageDescription?.value).slice(0, 500),
    date: plain(meta.DateTimeOriginal?.value).slice(0, 60),
    author: authorText(meta),
    license: plain(meta.LicenseShortName?.value) || meta.License.value,
    licenseUrl: /^https?:\/\//.test(licenseUrl) ? licenseUrl.replace(/^http:/, 'https:') : '',
  }
}

const IMAGE_PROPS = {
  prop: 'imageinfo',
  iiprop: 'url|extmetadata|mime|size',
  iiextmetadatafilter: 'License|LicenseShortName|LicenseUrl|Artist|Credit|ObjectName|ImageDescription|DateTimeOriginal',
}

function url(base, params) {
  return `${base}?${new URLSearchParams({ format: 'json', origin: '*', ...params })}`
}

// Follow Wikipedia's "normalized" and "redirects" lists: requested title -> final article.
function finalTitles(query) {
  const map = new Map()
  for (const n of query.normalized || []) map.set(n.from, n.to)
  const redirects = new Map((query.redirects || []).map((r) => [r.from, r.to]))
  return (title) => {
    let t = map.get(title) || title
    if (redirects.has(t)) t = redirects.get(t)
    return t
  }
}

// List page: short Wikipedia text and a lead photo for every museum, in two requests.
// Returns [{ ...museum, summary, wikiUrl, photo }]. Text or photo can be missing.
export async function loadMuseumList({ signal } = {}) {
  const titles = MUSEUMS.map((m) => m.wiki).filter(Boolean)
  const wiki = await getJson(url(WIKI_API, {
    action: 'query', redirects: '1', titles: titles.join('|'),
    prop: 'extracts|pageimages|info', exintro: '1', explaintext: '1', exsentences: '2', exlimit: '20',
    piprop: 'name', pilicense: 'free', inprop: 'url',
  }), signal)
  const resolve = finalTitles(wiki.query || {})
  const pages = new Map(Object.values(wiki.query?.pages || {}).filter((p) => !('missing' in p)).map((p) => [p.title, p]))

  // Lead photos: Wikipedia names the file; its license is checked on Commons like any other photo.
  const files = [...new Set([...pages.values()].map((p) => p.pageimage).filter(Boolean))]
  const photos = new Map()
  if (files.length) {
    try {
      const commons = await getJson(url(COMMONS_API, {
        action: 'query', titles: files.map((f) => `File:${f}`).join('|'), iiurlwidth: '640', ...IMAGE_PROPS,
      }), signal)
      const resolveFile = finalTitles(commons.query || {})
      const byTitle = new Map(Object.values(commons.query?.pages || {}).map((p) => [p.title, p]))
      for (const f of files) {
        const page = byTitle.get(resolveFile(`File:${f}`))
        const photo = page ? toPhoto(page) : null
        if (photo) photos.set(f, photo)
      }
    } catch (err) {
      // Without photos the list still works (text only).
      if (signal?.aborted) throw err
      console.warn('Museum lead photos skipped:', err)
    }
  }

  return MUSEUMS.map((m) => {
    const page = m.wiki ? pages.get(resolve(m.wiki)) : null
    return {
      ...m,
      summary: page?.extract || '',
      wikiTitle: page?.title || '',
      wikiUrl: page?.fullurl || '',
      photo: page?.pageimage ? photos.get(page.pageimage) || null : null,
    }
  })
}

const MAX_PHOTOS = 60

// Museum page: the whole Wikipedia introduction and the museum's Commons photos.
export async function loadMuseum(id, { signal } = {}) {
  const museum = findMuseum(id)
  if (!museum) return null

  let wiki = null
  if (museum.wiki) {
    const data = await getJson(url(WIKI_API, {
      action: 'query', redirects: '1', titles: museum.wiki,
      prop: 'extracts|info', exintro: '1', explaintext: '1', inprop: 'url',
    }), signal)
    const page = Object.values(data.query?.pages || {}).find((p) => !('missing' in p))
    if (page?.extract) {
      wiki = {
        title: page.title,
        url: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title)}`,
        paragraphs: page.extract.split(/\n+/).map((t) => t.trim()).filter(Boolean),
      }
    }
  }

  // One category after another (not at once), to stay under Wikimedia's burst limit.
  const seen = new Set()
  const photos = []
  for (const cat of museum.cats) {
    const data = await getJson(url(COMMONS_API, {
      action: 'query', generator: 'categorymembers', gcmtitle: `Category:${cat}`, gcmtype: 'file', gcmlimit: '50',
      iiurlwidth: '500', ...IMAGE_PROPS,
    }), signal)
    const pages = Object.values(data.query?.pages || {}).sort((a, b) => (a.title || '').localeCompare(b.title || ''))
    for (const page of pages) {
      const photo = toPhoto(page)
      if (photo && !seen.has(photo.id)) {
        seen.add(photo.id)
        photos.push(photo)
      }
    }
    if (photos.length >= MAX_PHOTOS) break
  }

  return { ...museum, wiki, photos: photos.slice(0, MAX_PHOTOS) }
}

export function museumsErrorText(kind) {
  if (kind === 'offline') return 'Nėra interneto ryšio. Kai ryšys grįš, pabandykite dar kartą.'
  if (kind === 'blocked') return 'Wikipedia ir Wikimedia Commons laikinai riboja užklausas. Pabandykite po minutės.'
  return 'Wikipedia arba Wikimedia Commons šiuo metu neatsako. Pabandykite dar kartą po kelių akimirkų.'
}

// Named Commons files (e.g. the classic picture of each optical illusion), in one request.
// Returns Map(fileName -> photo); a file whose license is not allowed is simply missing.
export async function loadCommonsFiles(fileNames, { signal, width = 640 } = {}) {
  const names = [...new Set(fileNames.filter(Boolean))]
  const result = new Map()
  if (!names.length) return result
  const data = await getJson(url(COMMONS_API, {
    action: 'query', titles: names.map((f) => `File:${f}`).join('|'), iiurlwidth: String(width), ...IMAGE_PROPS,
  }), signal)
  const resolve = finalTitles(data.query || {})
  const byTitle = new Map(Object.values(data.query?.pages || {}).map((p) => [p.title, p]))
  for (const name of names) {
    const page = byTitle.get(resolve(`File:${name}`))
    const photo = page ? toPhoto(page, { allowSvg: true }) : null
    if (photo) result.set(name, photo)
  }
  return result
}
