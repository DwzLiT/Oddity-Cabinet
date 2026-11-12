// Cleveland Museum of Art Open Access API: free, no key, CORS enabled.
// Docs: https://openaccess-api.clevelandart.org/
// License: with cc0=1 every work, its image AND its texts are CC0 (public domain).
// One search request returns all fields we need, so a catalog page costs one request.
//
// Why CMA and not the Art Institute of Chicago: AIC images sit behind a Cloudflare bot check
// (2026-11-11, also on a phone's mobile network), so they can't be shown inside our page.

import { createSessionCache } from '../lib/sessionCache.js'
import { htmlToParagraphs } from '../lib/htmlText.js'
import { MET_ERAS, MET_MEDIUMS, MET_PLACES } from './met.js'

const BASE = 'https://openaccess-api.clevelandart.org/api/artworks/'
// A search CMA hasn't seen lately can take 7+ s (the same one again: 0.2 s), so we wait longer.
const TIMEOUT_MS = 20000

const store = createSessionCache('cma:v1:')
const memory = new Map()

// Themes for CMA, from the most works to the fewest (counted 2026-11-11, CC0 with image).
// CMA has almost no automata (only manuscript pages about them), no curiosity cabinets and no
// mechanical toys, so "Rankraščiai" replaces "Automatai" and the other two are left out.
// "Įvairūs" is CMA's own type "Miscellaneous": things that fit no other group (Fabergé
// miniatures, snuff boxes, a turtle bell push…). A theme with `type` asks CMA by type, not by text.
// Themes were picked after looking at their results; words that only appear in descriptions
// ("death", "two-headed", "mythical") gave random works and were left out.
export const CMA_THEMES = [
  // First on purpose: the page opens with it, and masks are striking and almost all have curator texts.
  { q: 'mask', label: 'Kaukės' }, // ~250
  { q: 'manuscript', label: 'Rankraščiai' }, // ~3900
  { q: 'miscellaneous', label: 'Įvairūs', type: 'Miscellaneous' }, // ~490
  { q: 'dragon', label: 'Drakonai' }, // ~390
  { q: 'amulet', label: 'Amuletai' }, // ~140
  { q: 'demon', label: 'Demonai' }, // ~130
  { q: 'reliquary', label: 'Relikvijoriai' }, // ~70
  { q: 'monster', label: 'Monstrai' }, // ~65
  { q: 'skull', label: 'Kaukolės' }, // ~60
  { q: 'griffin', label: 'Grifai' }, // ~50
  { q: 'devil', label: 'Velniai' }, // ~50
  { q: 'magic', label: 'Raganavimas' }, // ~40
  { q: 'doll', label: 'Lėlės' }, // ~40
  { q: 'sphinx', label: 'Sfinksai' }, // ~33
  { q: 'unicorn', label: 'Vienaragiai' }, // ~19
  { q: 'mermaid', label: 'Undinės' }, // ~13
  { q: 'memento mori', label: 'Memento mori' }, // ~5
]

// Places, eras and materials use the same values as the Met, so these filters work for both.
export const CMA_PLACES = MET_PLACES
export const CMA_ERAS = MET_ERAS
export const CMA_MEDIUMS = MET_MEDIUMS
// CMA's `medium` filter knows most Met words; "Textiles" finds almost nothing there, so that one
// is searched as a plain word instead.
const MEDIUM_AS_WORD = { Textiles: 'textile' }

// Departments are different in each museum; values are CMA's own department names.
export const CMA_DEPARTMENTS = [
  { value: 'Egyptian and Ancient Near Eastern Art', label: 'Egiptas ir Senovės Artimieji Rytai' },
  { value: 'Greek and Roman Art', label: 'Graikų ir romėnų menas' },
  { value: 'Medieval Art', label: 'Viduramžiai' },
  { value: 'Islamic Art', label: 'Islamo menas' },
  { value: 'African Art', label: 'Afrikos menas' },
  { value: 'Art of the Americas', label: 'Amerikų menas' },
  { value: 'Oceania', label: 'Okeanija' },
  { value: 'Chinese Art', label: 'Kinijos menas' },
  { value: 'Japanese Art', label: 'Japonijos menas' },
  { value: 'Korean Art', label: 'Korėjos menas' },
  { value: 'Indian and Southeast Asian Art', label: 'Indija ir Pietryčių Azija' },
  { value: 'Decorative Art and Design', label: 'Dekoratyvinis menas ir dizainas' },
  { value: 'European Painting and Sculpture', label: 'Europos tapyba ir skulptūra' },
  { value: 'Textiles', label: 'Tekstilė' },
  { value: 'Drawings', label: 'Piešiniai' },
  { value: 'Prints', label: 'Graviūros' },
  { value: 'Photography', label: 'Fotografija' },
]

export class CmaError extends Error {
  constructor(kind, message, status) {
    super(message)
    this.kind = kind // 'blocked' | 'offline' | 'server' | 'missing'
    this.status = status
  }
}

function classify(err) {
  if (err instanceof CmaError) return err
  if (err.status === 404) return new CmaError('missing', 'CMA API 404', 404)
  if (err.status === 403 || err.status === 429) return new CmaError('blocked', `CMA API ${err.status}`, err.status)
  if (err.status) return new CmaError('server', `CMA API ${err.status}`, err.status)
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return new CmaError('offline', 'Offline')
  return new CmaError('server', err.message || 'CMA API unreachable')
}

// Fetch JSON with cache and timeout. Stops at once when the caller aborts.
// No Referer, so the museum doesn't learn which of our pages the visitor is on (more private;
// it also avoided a firewall block at another museum).
// persist: false = keep the answer in memory only (big raw answers we shrink and cache ourselves).
async function getJson(url, signal, { persist = true } = {}) {
  if (memory.has(url)) return memory.get(url)
  const cached = persist ? store.read(url) : undefined
  if (cached !== undefined) {
    memory.set(url, cached)
    return cached
  }
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  let res
  try {
    res = await fetch(url, {
      referrerPolicy: 'no-referrer',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
  } catch (err) {
    if (signal?.aborted) throw err
    throw classify(err)
  }
  if (!res.ok) throw classify({ status: res.status })
  const data = await res.json()
  if (persist) {
    memory.set(url, data)
    store.write(url, data)
  }
  return data
}

// Only the fields a catalog card needs, so answers (and the cache) stay small.
const CARD_FIELDS = ['id', 'accession_number', 'title', 'creation_date', 'creators', 'culture', 'technique', 'department', 'type',
  'images', 'url', 'share_license_status', 'is_highlight']
// Extra fields used only to rank the first results by how interesting they are (see rankPool).
const RANK_FIELDS = ['did_you_know', 'description', 'wall_description', 'exhibitions', 'citations']
// Just enough to know whether a work has a curator text (for pages after the ranked ones).
const DESC_FIELDS = ['description', 'wall_description']

const firstCreator = (obj) => obj.creators?.[0]?.description || ''
const firstCulture = (obj) => obj.culture?.[0] || ''

// Turn a CMA artwork into our common exhibit shape (same fields as museum_items).
export function toExhibit(obj) {
  const creator = firstCreator(obj) || firstCulture(obj)
  return {
    type: 'oddity',
    source: 'cma',
    // The accession number ("1945.383") is the exhibit's ID with us, see getCmaObject.
    external_id: String(obj.accession_number || obj.id),
    title: (obj.title || 'Be pavadinimo').slice(0, 300),
    image_url: obj.images?.web?.url || null,
    source_url: obj.url || `https://clevelandart.org/art/${obj.accession_number || ''}`,
    license: 'Public Domain (CC0)',
    creator: creator || null,
    // Extra fields for display only (not saved to the database):
    date: obj.creation_date || '',
    medium: obj.technique || '',
    department: obj.department || '',
    isHighlight: Boolean(obj.is_highlight),
    sourceName: 'The Cleveland Museum of Art',
  }
}

// Only known option values reach the API, so a hand-edited page address can't inject odd parameters.
const pick = (list, value) => list.find((o) => o.value === value)

// "Interesting first": the 108 best-matching works (6 catalog pages) are ranked.
// 1. Works WITH a curator description always come first (a picture without any text looks
//    poor in the viewer; the user preferred fewer highlights but with descriptions, 2026-11-11).
// 2. Inside each group, by signs that people found the work worth showing:
//    highlight +10, each exhibition +1 (max 10), each book or article citing it +0.5 (max 5),
//    a "did you know" fact +3.
// Ties keep CMA's own best-match order. After those 108, the normal CMA order continues, and each
// of those pages also shows its works with a description first.
// This costs one bigger request (~200 kB, cached small); if it fails, the page loads unranked.
const POOL = 108
const pools = createSessionCache('cma-pool:v2:')
const poolMemory = new Map()

const count = (x) => (Array.isArray(x) ? x.length : 0)
function interest(obj) {
  const shows = count(obj.exhibitions?.current) + count(obj.exhibitions?.legacy) + count(obj.exhibitions)
  return (obj.is_highlight ? 10 : 0) + Math.min(shows, 10) + Math.min(count(obj.citations), 10) * 0.5
    + (obj.did_you_know ? 3 : 0)
}
const hasCuratorText = (obj) => Boolean((obj.description || obj.wall_description || '').trim())
// Card with the "Su aprašymu" mark; works with a description first, otherwise the same order.
const withDescriptionFirst = (objs) => objs
  .map((obj, i) => ({ obj, i, desc: hasCuratorText(obj) }))
  .sort((a, b) => Number(b.desc) - Number(a.desc) || a.i - b.i)
  .map(({ obj, desc }) => ({ ...toExhibit(obj), hasDescription: desc }))

async function rankPool(params, signal) {
  // The same pool for every page of one search (page size and position are not part of the key).
  const p = new URLSearchParams(params)
  p.set('limit', String(POOL))
  p.set('skip', '0')
  p.set('fields', [...CARD_FIELDS, ...RANK_FIELDS].join(','))
  const key = p.toString()
  if (poolMemory.has(key)) return poolMemory.get(key)
  const cached = pools.read(key)
  if (cached) {
    poolMemory.set(key, cached)
    return cached
  }
  const found = await getJson(`${BASE}?${p}`, signal, { persist: false })
  const raw = found.data || []
  const items = raw
    .map((obj, i) => ({ obj, i, desc: hasCuratorText(obj), score: interest(obj) }))
    .filter(({ obj }) => obj.share_license_status === 'CC0' && obj.images?.web?.url)
    .sort((a, b) => Number(b.desc) - Number(a.desc) || b.score - a.score || a.i - b.i)
    .map(({ obj, desc }) => ({ ...toExhibit(obj), hasDescription: desc }))
  // rawCount: how many API positions the pool covers (the normal order continues after them).
  const pool = { total: found.info?.total || 0, items, rawCount: raw.length }
  poolMemory.set(key, pool)
  pools.write(key, pool)
  return pool
}

// Search CMA and return CC0 works that have an image.
// filters: { department, place, era, medium, highlight, onView } (all optional)
export async function searchCma(query, { limit = 18, offset = 0, filters = {}, signal } = {}) {
  const typeTheme = CMA_THEMES.find((t) => t.type && t.q === query)
  const words = typeTheme ? [] : [(query || '').trim().slice(0, 100)]
  const params = new URLSearchParams({
    has_image: '1', cc0: '1', limit: String(limit), skip: String(offset), fields: CARD_FIELDS.join(','),
  })
  if (typeTheme) params.set('type', typeTheme.type)

  const dept = pick(CMA_DEPARTMENTS, filters.department)
  const place = pick(CMA_PLACES, filters.place)
  const era = pick(CMA_ERAS, filters.era)
  const medium = pick(CMA_MEDIUMS, filters.medium)
  if (dept) params.set('department', dept.value)
  // CMA has no place filter; the place word in the search finds it in the culture text ("Egypt, …").
  if (place) words.push(place.value)
  if (era) {
    params.set('created_after', String(era.dateBegin))
    params.set('created_before', String(era.dateEnd))
  }
  if (medium && MEDIUM_AS_WORD[medium.value]) words.push(MEDIUM_AS_WORD[medium.value])
  else if (medium) params.set('medium', medium.value)
  if (filters.highlight) params.set('highlight', '1')
  if (filters.onView) params.set('currently_on_view', '1')

  const q = words.filter(Boolean).join(' ')
  if (q) params.set('q', q)

  // The ranked first pages; after them (or if ranking failed) the normal CMA order.
  let pool = null
  try {
    pool = await rankPool(params, signal)
  } catch (err) {
    if (signal?.aborted) throw err
    console.warn('CMA ranking skipped:', err)
  }
  if (pool) {
    const fromPool = pool.items.slice(offset, offset + limit)
    const need = limit - fromPool.length
    const rawStart = pool.rawCount + Math.max(0, offset - pool.items.length)
    let rest = []
    if (need > 0 && rawStart < pool.total) {
      const p = new URLSearchParams(params)
      p.set('limit', String(need))
      p.set('skip', String(rawStart))
      p.set('fields', [...CARD_FIELDS, ...DESC_FIELDS].join(','))
      const more = await getJson(`${BASE}?${p}`, signal)
      rest = withDescriptionFirst((more.data || []).filter((o) => o.share_license_status === 'CC0' && o.images?.web?.url))
    }
    // Pool items may be a few fewer than the API positions they cover (a work without a picture).
    const pageTotal = pool.total - (pool.rawCount - pool.items.length)
    return { total: pool.total, pageTotal, items: [...fromPool, ...rest], hasMore: offset + limit < pageTotal }
  }

  const found = await getJson(`${BASE}?${params}`, signal)
  const total = found.info?.total || 0
  const items = (found.data || [])
    .filter((o) => o.share_license_status === 'CC0' && o.images?.web?.url)
    .map(toExhibit)
  return { total, items, hasMore: offset + limit < total }
}

// Full data for the exhibit page, looked up by accession number (e.g. "1945.383").
// Why not /artworks/{id}: that address answers without a CORS header (2026-11-11), so the browser
// refuses it. The search address has the header, and `accession_number` finds the work there.
// It also finds related numbers ("1945.383.a"), so we keep only the exact one.
// Returns null when the work doesn't exist.
export async function getCmaObject(accession, { signal } = {}) {
  // Only letters, digits, dots and dashes reach the API (e.g. "1945.383", "2014.1.a").
  if (!/^[A-Za-z0-9.-]{1,40}$/.test(String(accession))) return null
  let obj
  try {
    const params = new URLSearchParams({ accession_number: accession, limit: '20' })
    const found = await getJson(`${BASE}?${params}`, signal)
    obj = (found.data || []).find((o) => o.accession_number === accession)
  } catch (err) {
    if (err.kind === 'missing') return null
    throw err
  }
  if (!obj) return null
  const isPublicDomain = obj.share_license_status === 'CC0'
  // Pictures: { small, large }. "web" is about 900 px; "print" is bigger, for the "open large" link.
  const pictures = [obj.images, ...(isPublicDomain ? obj.alternate_images || [] : [])]
    .filter((img) => img?.web?.url)
    .slice(0, 5)
    // view = what the photo viewer shows: the print size (about 3000 px) is fine on demand.
    .map((img) => ({ small: img.web.url, large: img.print?.url || img.web.url, view: img.print?.url || img.web.url }))
  return {
    ...toExhibit(obj),
    isPublicDomain,
    hasImage: pictures.length > 0,
    pictures,
    alt: '',
    artist: (obj.creators || []).map((c) => c.description).filter(Boolean).join('; '),
    objectName: obj.type || '',
    artistBio: '',
    culture: firstCulture(obj),
    country: '',
    place: '',
    period: '',
    dimensions: obj.measurements || '',
    classification: '',
    creditLine: obj.creditline || '',
    accessionNumber: obj.accession_number || '',
    gallery: obj.current_location ? `${obj.current_location} (eksponuojama)` : '',
    isHighlight: Boolean(obj.is_highlight),
    tags: [],
    // e.g. "https://www.wikidata.org/wiki/Q79902302" -> "Q79902302" (used only if there is no curator text)
    wikidataId: (obj.external_resources?.wikidata?.[0] || '').match(/\/(Q\d+)$/)?.[1] || '',
    // Real texts from the museum (CC0): the description and, if there is one, a short fun fact.
    curatorText: htmlToParagraphs(obj.description || obj.wall_description),
    funFact: htmlToParagraphs(obj.did_you_know).join(' '),
  }
}

// "Ar žinojai?" candidates: the first 100 works of a theme with their curator description
// (plain-text paragraphs). lib/discovery.js picks one whose text is about the work itself.
// The curator texts are CC0 like everything else from CMA.
export async function loadCmaDescribed(theme, { signal } = {}) {
  const params = new URLSearchParams({
    has_image: '1', cc0: '1', limit: '100', skip: '0', fields: [...CARD_FIELDS, ...DESC_FIELDS].join(','),
  })
  if (theme.type) params.set('type', theme.type)
  else params.set('q', theme.q)
  const found = await getJson(`${BASE}?${params}`, signal, { persist: false })
  return (found.data || [])
    .filter((o) => o.share_license_status === 'CC0' && o.images?.web?.url)
    .map((o) => ({
      item: toExhibit(o),
      paragraphs: htmlToParagraphs(o.description || o.wall_description),
      textCredit: { name: 'The Cleveland Museum of Art', url: o.url, license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    }))
}

export function cmaErrorText(kind) {
  if (kind === 'offline') return 'Nėra interneto ryšio. Kai ryšys grįš, bandysime iš naujo patys.'
  if (kind === 'blocked') return 'Klivlando meno muziejus laikinai riboja užklausas. Pabandykite po minutės.'
  return 'Klivlando meno muziejus šiuo metu neatsako. Pabandykite dar kartą po kelių akimirkų.'
}
