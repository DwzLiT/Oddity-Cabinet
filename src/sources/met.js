// The Metropolitan Museum of Art Collection API: free, no key, CORS enabled.
// Docs: https://metmuseum.github.io/
// Note: /v1/search was retired on 2026-10-01; search now lives at /v1.1/search (offset + limit).

import { createSessionCache } from '../lib/sessionCache.js'

const BASE = 'https://collectionapi.metmuseum.org/public/collection'
const TIMEOUT_MS = 10000

// Ready-made themes for the oddities hall (English, because the Met indexes English text).
// Sorted from the most works to the fewest, like CMA's (counted 2026-11-11, with image; the Met
// can't count public-domain works only, so the real number shown is a bit lower).
// Labels match CMA_THEMES on purpose: switching museums keeps a theme with the same label.
// The last three exist only at the Met. CMA's "Įvairūs" is left out: the Met has no such type.
export const MET_THEMES = [
  { q: 'dragon', label: 'Drakonai' }, // ~36000
  { q: 'mask', label: 'Kaukės' }, // ~7400
  { q: 'manuscript', label: 'Rankraščiai' }, // ~2700
  { q: 'amulet', label: 'Amuletai' }, // ~2100
  { q: 'skull', label: 'Kaukolės' }, // ~1800
  { q: 'sphinx', label: 'Sfinksai' }, // ~900
  { q: 'magic', label: 'Raganavimas' }, // ~900
  { q: 'griffin', label: 'Grifai' }, // ~700
  { q: 'monster', label: 'Monstrai' }, // ~670
  { q: 'demon', label: 'Demonai' }, // ~570
  { q: 'doll', label: 'Lėlės' }, // ~400
  { q: 'unicorn', label: 'Vienaragiai' }, // ~340
  { q: 'reliquary', label: 'Relikvijoriai' }, // ~340
  { q: 'devil', label: 'Velniai' }, // ~240
  { q: 'mermaid', label: 'Undinės' }, // ~140
  { q: 'automaton', label: 'Automatai' }, // ~32
  { q: 'memento mori', label: 'Memento mori' }, // ~28
  { q: 'curiosity cabinet', label: 'Kuriozų kabinetai' }, // ~15
  { q: 'mechanical toy', label: 'Mechaniniai žaislai' }, // ~13
]

// Filter options. Values go straight to the Met API, labels are shown in the UI.
// IDs come from GET /v1/departments (only the ones that make sense for oddities).
export const MET_DEPARTMENTS = [
  { value: '10', label: 'Egipto menas' },
  { value: '13', label: 'Graikų ir romėnų menas' },
  { value: '3', label: 'Senovės Vakarų Azija' },
  { value: '5', label: 'Afrika, Okeanija, Amerikos' },
  { value: '6', label: 'Azijos menas' },
  { value: '14', label: 'Islamo menas' },
  { value: '17', label: 'Viduramžiai' },
  { value: '7', label: 'The Cloisters' },
  { value: '12', label: 'Europos skulptūra ir dekoratyvinis menas' },
  { value: '4', label: 'Ginklai ir šarvai' },
  { value: '18', label: 'Muzikos instrumentai' },
  { value: '1', label: 'Amerikos dekoratyvinis menas' },
  { value: '9', label: 'Piešiniai ir graviūros' },
  { value: '19', label: 'Fotografija' },
]

export const MET_PLACES = [
  { value: 'Egypt', label: 'Egiptas' },
  { value: 'China', label: 'Kinija' },
  { value: 'Japan', label: 'Japonija' },
  { value: 'India', label: 'Indija' },
  { value: 'Iran', label: 'Iranas' },
  { value: 'Greece', label: 'Graikija' },
  { value: 'Italy', label: 'Italija' },
  { value: 'France', label: 'Prancūzija' },
  { value: 'Germany', label: 'Vokietija' },
  { value: 'England', label: 'Anglija' },
  { value: 'Mexico', label: 'Meksika' },
  { value: 'Peru', label: 'Peru' },
  { value: 'Nigeria', label: 'Nigerija' },
  { value: 'Papua New Guinea', label: 'Papua Naujoji Gvinėja' },
]

// Negative years are BC; the Met API accepts them.
export const MET_ERAS = [
  { value: 'ancient', label: 'Senovė (iki 500 m.)', dateBegin: -5000, dateEnd: 500 },
  { value: 'medieval', label: 'Viduramžiai (500–1500)', dateBegin: 500, dateEnd: 1500 },
  { value: 'early-modern', label: '1500–1700', dateBegin: 1500, dateEnd: 1700 },
  { value: 'enlightenment', label: '1700–1850', dateBegin: 1700, dateEnd: 1850 },
  { value: 'modern', label: 'Po 1850', dateBegin: 1850, dateEnd: 2030 },
]

export const MET_MEDIUMS = [
  { value: 'Gold', label: 'Auksas' },
  { value: 'Silver', label: 'Sidabras' },
  { value: 'Bronze', label: 'Bronza' },
  { value: 'Ivory', label: 'Dramblio kaulas' },
  { value: 'Wood', label: 'Medis' },
  { value: 'Glass', label: 'Stiklas' },
  { value: 'Ceramics', label: 'Keramika' },
  { value: 'Textiles', label: 'Tekstilė' },
  { value: 'Bone', label: 'Kaulas' },
]

// Be gentle with the Met: its bot protection (Imperva) briefly blocks a browser that sends
// hundreds of requests quickly. So we:
//  1. cache answers in memory and in sessionStorage (survives reload, cleared when the tab closes),
//  2. send at most MAX_PARALLEL requests at once and retry a failed one once,
//  3. stop sending anything for BLOCK_PAUSE_MS once the Met starts refusing us ("circuit breaker").
const MAX_PARALLEL = 6
const RETRY_DELAY_MS = 1500
const BLOCK_PAUSE_MS = 60000
// Bump the version when the stored shape changes; older entries are removed automatically.
const store = createSessionCache('met:v3:')
const MISSING = { missing: true } // remembered 404, so removed objects aren't asked for again
const memory = new Map()

// Error kinds the page can explain to the visitor.
export class MetError extends Error {
  constructor(kind, message, status) {
    super(message)
    this.kind = kind // 'blocked' | 'offline' | 'server' | 'missing'
    this.status = status
  }
}

let blockedUntil = 0
export const metBlockedUntil = () => blockedUntil
export function resetMetBlock() { blockedUntil = 0 }

// Keep only the fields we show (catalog card + exhibit page), so many more objects fit
// into sessionStorage (~5 MB).
const OBJECT_FIELDS = ['objectID', 'isPublicDomain', 'primaryImageSmall', 'primaryImage', 'title', 'objectName',
  'artistDisplayName', 'artistDisplayBio', 'culture', 'country', 'period', 'dynasty', 'objectURL', 'objectDate',
  'medium', 'dimensions', 'department', 'classification', 'creditLine', 'accessionNumber', 'isHighlight',
  'GalleryNumber', 'objectWikidata_URL']
const slim = (obj) => ({
  ...Object.fromEntries(OBJECT_FIELDS.map((k) => [k, obj[k]])),
  additionalImages: (obj.additionalImages || []).slice(0, 4),
  tags: (obj.tags || []).map((t) => t.term).filter(Boolean).slice(0, 8),
})

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const id = setTimeout(resolve, ms)
  signal?.addEventListener('abort', () => { clearTimeout(id); reject(signal.reason) }, { once: true })
})

// A blocked request has no CORS headers, so the browser only says "Failed to fetch" (TypeError).
// With the internet up, that almost always means the Met's protection said no.
function classify(err) {
  if (err instanceof MetError) return err
  if (err.status === 404) return new MetError('missing', 'Met API 404', 404)
  if (err.status === 403 || err.status === 429) return new MetError('blocked', `Met API ${err.status}`, err.status)
  if (err.status) return new MetError('server', `Met API ${err.status}`, err.status)
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return new MetError('offline', 'Offline')
  if (err.name === 'TimeoutError') return new MetError('server', 'Met API timeout')
  return new MetError('blocked', err.message)
}

async function fetchOnce(url, signal) {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  let res
  try {
    res = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
  } catch (err) {
    if (signal?.aborted) throw err
    throw classify(err)
  }
  if (!res.ok) throw classify({ status: res.status })
  return res.json()
}

// Fetch JSON with cache, timeout, one retry and the circuit breaker.
// Stops at once when the caller aborts (e.g. the visitor picked another filter).
async function getJson(url, signal, { isObject = false } = {}) {
  let data = memory.get(url) ?? store.read(url)
  if (data === undefined) {
    if (Date.now() < blockedUntil) throw new MetError('blocked', 'Paused after Met refused requests')
    try {
      try {
        data = await fetchOnce(url, signal)
      } catch (err) {
        if (signal?.aborted || err.kind === 'missing' || err.kind === 'offline') throw err
        await sleep(RETRY_DELAY_MS, signal)
        data = await fetchOnce(url, signal)
      }
    } catch (err) {
      if (err.kind === 'missing') data = MISSING
      else {
        if (err.kind === 'blocked') blockedUntil = Date.now() + BLOCK_PAUSE_MS
        throw err
      }
    }
    if (isObject && data !== MISSING) data = slim(data)
    store.write(url, data)
  }
  memory.set(url, data)
  if (data.missing) throw new MetError('missing', 'Met API 404', 404)
  return data
}

// Run fn over items with at most `limit` running at the same time; keeps the order.
async function mapLimited(items, limit, fn) {
  const results = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const i = next++
      try {
        results[i] = { status: 'fulfilled', value: await fn(items[i]) }
      } catch (reason) {
        results[i] = { status: 'rejected', reason }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

// Turn a Met object into our common exhibit shape (same fields as museum_items).
export function toExhibit(obj) {
  const creator = [obj.artistDisplayName, obj.culture].filter(Boolean).join(', ')
  return {
    type: 'oddity',
    source: 'met',
    external_id: String(obj.objectID),
    title: (obj.title || obj.objectName || 'Be pavadinimo').slice(0, 300),
    image_url: obj.primaryImageSmall || obj.primaryImage || null,
    source_url: obj.objectURL || `https://www.metmuseum.org/art/collection/search/${obj.objectID}`,
    license: 'Public Domain (CC0)',
    creator: creator || null,
    // Extra fields for display only (not saved to the database):
    date: obj.objectDate || '',
    medium: obj.medium || '',
    department: obj.department || '',
    isHighlight: Boolean(obj.isHighlight),
    // The Met has no description text; one can be found only via its Wikidata link (Wikipedia).
    hasWikidata: /\/Q\d+$/.test(obj.objectWikidata_URL || ''),
    sourceName: 'The Metropolitan Museum of Art',
  }
}

// Full data for the exhibit page. Returns null when the object doesn't exist (404);
// throws MetError when the Met is unreachable or blocking.
export async function getMetObject(id, { signal } = {}) {
  if (!/^\d{1,9}$/.test(String(id))) return null // only numeric IDs reach the API
  try {
    const obj = await getJson(`${BASE}/v1/objects/${id}`, signal, { isObject: true })
    return {
      ...toExhibit(obj),
      isPublicDomain: Boolean(obj.isPublicDomain),
      hasImage: Boolean(obj.primaryImageSmall || obj.primaryImage),
      // Pictures: { small, large }. "web-large" is ~100 KB, "original" can be several MB,
      // so we show the small one and link to the large one. Extra images are the same
      // object from other sides, public domain like the main one.
      pictures: [
        { small: obj.primaryImageSmall || obj.primaryImage, large: obj.primaryImage || obj.primaryImageSmall },
        ...(obj.isPublicDomain ? obj.additionalImages || [] : [])
          .map((url) => ({ small: url.replace('/original/', '/web-large/'), large: url })),
      ].filter((p) => p.small),
      artist: obj.artistDisplayName || '',
      objectName: obj.objectName || '',
      artistBio: obj.artistDisplayBio || '',
      culture: obj.culture || '',
      country: obj.country || '',
      period: [obj.period, obj.dynasty].filter(Boolean).join(', '),
      dimensions: obj.dimensions || '',
      classification: obj.classification || '',
      creditLine: obj.creditLine || '',
      accessionNumber: obj.accessionNumber || '',
      gallery: obj.GalleryNumber ? `Nr. ${obj.GalleryNumber} (eksponuojama)` : '',
      isHighlight: Boolean(obj.isHighlight),
      tags: obj.tags || [],
      // e.g. "https://www.wikidata.org/wiki/Q116313203" -> "Q116313203" (used to find a Wikipedia article)
      wikidataId: (obj.objectWikidata_URL || '').match(/\/(Q\d+)$/)?.[1] || '',
    }
  } catch (err) {
    if (err.kind === 'missing') return null
    throw err
  }
}

// Text for the error state, shared by the catalog and the exhibit page.
export function metErrorText(kind, seconds) {
  if (kind === 'offline') return 'Nėra interneto ryšio. Kai ryšys grįš, bandysime iš naujo patys.'
  if (kind === 'blocked') {
    return 'Met muziejus laikinai riboja užklausas (per daug paspaudimų per trumpą laiką). '
      + `Bandysime vėl po ${seconds} s.`
  }
  return 'Met muziejus šiuo metu neatsako. Pabandykite dar kartą po kelių akimirkų.'
}

// The Met often has several objects from one set (e.g. two "Mermaid, first half 16th century")
// that look the same on screen. Keep the first one when the text OR the image file repeats.
const norm = (s) => (s || '').toLowerCase().replace(/\s+/g, ' ').trim()
function dedupe(items) {
  const seen = new Set()
  return items.filter((item) => {
    const textKey = 'text:' + [item.title, item.date, item.creator].map(norm).join('|')
    const imageKey = 'img:' + norm(item.image_url?.split('/').pop())
    if (seen.has(textKey) || seen.has(imageKey)) return false
    seen.add(textKey)
    seen.add(imageKey)
    return true
  })
}

// Only known option values reach the API, so a hand-edited page address can't inject odd parameters.
const pick = (list, value) => list.find((o) => o.value === value)

// The Met's own highlights ("isHighlight": works its curators picked as the most important)
// come first, so the first pages are interesting instead of a random-looking order.
// The highlight list is only IDs and small (e.g. 89 for "mask"), so one request gets all of it.
// Pages after it come from the normal search with those IDs left out, so nothing repeats:
//   page window = [highlights…][normal search, minus highlights…]
// The normal search windows follow each other without gaps, so nothing is lost either.
const MAX_HIGHLIGHTS = 500

// Search the Met and return only public-domain objects that have an image.
// Some IDs from search return 404 on /objects; those are skipped instead of failing the page.
// filters: { department, place, era, medium, highlight, onView } (all optional)
export async function searchMet(query, { limit = 18, offset = 0, filters = {}, signal } = {}) {
  const params = new URLSearchParams({ q: query, hasImages: 'true' })

  const dept = pick(MET_DEPARTMENTS, filters.department)
  const place = pick(MET_PLACES, filters.place)
  const era = pick(MET_ERAS, filters.era)
  const medium = pick(MET_MEDIUMS, filters.medium)
  if (dept) params.set('departmentId', dept.value)
  if (place) params.set('geoLocation', place.value)
  if (era) {
    params.set('dateBegin', String(era.dateBegin))
    params.set('dateEnd', String(era.dateEnd))
  }
  if (medium) params.set('medium', medium.value)
  if (filters.highlight) params.set('isHighlight', 'true')
  if (filters.onView) params.set('isOnView', 'true')

  const searchIds = async (extra) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(extra)) p.set(k, String(v))
    return getJson(`${BASE}/v1.1/search?${p}`, signal)
  }

  let ids
  let total
  let pageTotal
  if (filters.highlight) {
    // Only highlights were asked for: the API already gives exactly those.
    const found = await searchIds({ limit, offset })
    ids = found.objectIDs || []
    total = found.total || 0
    pageTotal = total
  } else {
    const top = (await searchIds({ isHighlight: 'true', limit: MAX_HIGHLIGHTS, offset: 0 })).objectIDs || []
    const fromTop = top.slice(offset, offset + limit)
    const need = limit - fromTop.length
    let rest = []
    if (need > 0) {
      const found = await searchIds({ limit: need, offset: Math.max(0, offset - top.length) })
      total = found.total || 0
      const topSet = new Set(top)
      rest = (found.objectIDs || []).filter((id) => !topSet.has(id))
    } else {
      // The page is all highlights: ask only for the normal total (one ID; cached afterwards).
      total = (await searchIds({ limit: 1, offset: 0 })).total || 0
    }
    ids = [...fromTop, ...rest]
    // The pages walk the highlights AND the whole normal list (where highlights are skipped),
    // so there are a few more page slots than real objects; the last pages are a bit shorter.
    pageTotal = total + top.length
  }

  const results = await mapLimited(ids, MAX_PARALLEL,
    (id) => getJson(`${BASE}/v1/objects/${id}`, signal, { isObject: true }))
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

  // Removed objects (404) are simply skipped. But if the Met started blocking us or the internet
  // dropped, show that instead of a half-empty page; the cached part makes the next try cheap.
  const failures = results.filter((r) => r.status === 'rejected').map((r) => r.reason)
  const serious = failures.find((e) => e.kind === 'blocked' || e.kind === 'offline')
  if (serious) throw serious

  const objects = results.filter((r) => r.status === 'fulfilled').map((r) => r.value)
  // If every single object request failed, that is a real error, not an empty result.
  if (ids.length > 0 && objects.length === 0 && failures.some((e) => e.kind !== 'missing')) {
    throw failures.find((e) => e.kind !== 'missing')
  }

  // Inside the page, objects that can get a Wikipedia description come first (the Met API itself
  // has no descriptions, and we only know about the Wikidata link after loading the objects).
  const items = dedupe(
    objects
      .filter((o) => o.isPublicDomain && (o.primaryImageSmall || o.primaryImage))
      .map(toExhibit),
  ).map((item, i) => ({ item, i }))
    .sort((a, b) => Number(b.item.hasWikidata) - Number(a.item.hasWikidata) || a.i - b.i)
    .map(({ item }) => item)

  return { total, pageTotal, items, hasMore: offset + limit < pageTotal }
}
