// Wellcome Collection (London) Catalogue API: free, no key, CORS enabled.
// Docs: https://developers.wellcomecollection.org/
// A medical history collection: anatomy, mummies, plague, quacks, memento mori.
// Catalogue texts (titles, descriptions) are CC0. Each picture has its own license, so we ask
// the API for allowed licenses only AND check every picture again here (belt and braces).
// Allowed: public domain (pdm, cc-0) and attribution licenses (cc-by, cc-by-sa).
// Never shown: cc-by-nc*, "inc" (in copyright) and anything unknown.
//
// Approved by the instructor on 2026-11-11.

import { createApiClient } from '../lib/apiClient.js'
import { createSessionCache } from '../lib/sessionCache.js'
import { htmlToParagraphs } from '../lib/htmlText.js'
import { MET_ERAS } from './met.js'

const BASE = 'https://api.wellcomecollection.org/catalogue/v2'
const IIIF = 'https://iiif.wellcomecollection.org/image/'
const getJson = createApiClient('Wellcome API', { cachePrefix: 'wellcome:v2:', timeoutMs: 15000 })

// Our own license table: only these ids are ever shown; label and link come from here, not the API.
export const WELLCOME_LICENSES = {
  pdm: { label: 'Viešasis domenas (Public Domain Mark)', url: 'https://creativecommons.org/publicdomain/mark/1.0/', free: true },
  'cc-0': { label: 'Viešasis domenas (CC0)', url: 'https://creativecommons.org/publicdomain/zero/1.0/', free: true },
  'cc-by': { label: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/deed.lt', free: false },
  'cc-by-sa': { label: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.lt', free: false },
}
const ALLOWED = Object.keys(WELLCOME_LICENSES)

// Themes, most macabre first (counted 2026-11-11 with allowed licenses only).
// Labels shared with CMA ("Kaukolės", "Amuletai"…) keep the theme when switching museum.
export const WELLCOME_THEMES = [
  { q: 'memento mori', label: 'Memento mori' }, // ~160
  { q: 'dance of death', label: 'Mirties šokis' }, // ~250
  { q: 'skull', label: 'Kaukolės' }, // ~950
  { q: 'skeleton', label: 'Skeletai' }, // ~820
  { q: 'mummy', label: 'Mumijos' }, // ~57
  { q: 'ecorche', label: 'Anatomija be odos' }, // ~390
  { q: 'anatomical model', label: 'Anatominiai modeliai' }, // ~107
  { q: 'dissection', label: 'Skrodimai' }, // ~1000
  { q: 'body snatchers', label: 'Kūnų vagys' }, // ~33
  { q: 'conjoined twins', label: 'Siamo dvyniai' }, // ~155
  { q: 'monster', label: 'Monstrai' }, // ~455
  { q: 'mermaid', label: 'Undinės' }, // ~60
  { q: 'plague', label: 'Maras' }, // ~750
  { q: 'bloodletting', label: 'Kraujo nuleidimas' }, // ~134
  { q: 'leeches', label: 'Dėlės' }, // ~131
  { q: 'trepanning', label: 'Kaukolės gręžimas' }, // ~45
  { q: 'amputation', label: 'Amputacijos' }, // ~194
  { q: 'phrenology', label: 'Frenologija' }, // ~219
  { q: 'quack', label: 'Šarlatanai' }, // ~229
  { q: 'witchcraft', label: 'Raganavimas' }, // ~200
  { q: 'alchemy', label: 'Alchemija' }, // ~270
  { q: 'tapeworm', label: 'Kaspinuočiai' }, // ~15
  { q: 'amulet', label: 'Amuletai' }, // ~176
  { q: 'dragon', label: 'Drakonai' }, // ~287
  { q: 'unicorn', label: 'Vienaragiai' }, // ~46
]

// Same eras as the Met and CMA. Wellcome filters by production date ("1500-01-01").
export const WELLCOME_ERAS = MET_ERAS

// Why we search "works" (catalogue records) and not "images":
// one work (a book, an album) often has many page images, so the image search showed the same
// title over and over (2026-11-11: "dance of death" gave 100 images from only 75 titles).
// A work search gives one result per work and already contains its description, so we can
// sort the ones with a description first. That needs the whole list, so we fetch the
// best-matching works up to a limit, drop duplicates and split it into pages ourselves.
const PAGE_SIZE = 100
const MAX_PAGES = 3 // up to 300 works per search: ~0.5 s and ~90 kB per request
const lists = createSessionCache('wellcome-list:v1:')
const listMemory = new Map()

const year = (y) => String(y).padStart(4, '0')

// "https://iiif.wellcomecollection.org/image/L0033790/info.json" or ".../L0033790/full/300,/0/default.jpg"
// -> "L0033790". Only Wellcome's own image server is accepted, and the id may hold only safe characters.
function iiifId(location) {
  const url = location?.url || ''
  if (!url.startsWith(IIIF)) return ''
  const id = url.slice(IIIF.length).split('/')[0]
  return /^[A-Za-z0-9._-]{1,80}$/.test(id) ? id : ''
}
// IIIF lets us ask for the size we need: "!w,h" = fit inside w x h.
const iiifUrl = (id, size) => `${IIIF}${id}/full/${size}/0/default.jpg`

// The work's picture, only if its own license is allowed. (A work can pass the API's license
// filter through another item while its thumbnail is "inc" = in copyright: ~9 % of "skull".)
function allowedThumbnail(work) {
  const t = work?.thumbnail
  return t && ALLOWED.includes(t.license?.id) && iiifId(t) ? t : null
}

const contributorNames = (work) => (work?.contributors || []).map((c) => c.agent?.label).filter(Boolean)
const firstDate = (work) => (work?.production || []).flatMap((p) => (p.dates || []).map((d) => d.label)).find(Boolean) || ''
const cleanTitle = (work) => (work?.title || 'Be pavadinimo').replace(/\s+/g, ' ').trim().slice(0, 300)
// Letters and digits only: "Memento Mori." and "memento mori" are the same title.
const titleKey = (title) => title.toLowerCase().replace(/[^a-z0-9]/g, '')

// A description counts only if it says more than the title itself.
function hasRealDescription(work) {
  const key = titleKey((work?.description || '').replace(/<[^>]*>/g, ' '))
  return key.length > 20 && key !== titleKey(cleanTitle(work))
}

// Turn a Wellcome work into our common exhibit shape (same fields as museum_items).
export function toExhibit(work) {
  const thumb = allowedThumbnail(work)
  const lic = WELLCOME_LICENSES[thumb?.license?.id]
  const id = iiifId(thumb)
  return {
    type: 'oddity',
    source: 'wellcome',
    external_id: String(work.id),
    title: cleanTitle(work),
    image_url: id ? iiifUrl(id, '!400,400') : null,
    source_url: `https://wellcomecollection.org/works/${encodeURIComponent(work.id)}`,
    license: lic?.label || '',
    creator: contributorNames(work)[0] || null,
    // Extra fields for display only (not saved to the database):
    licenseUrl: lic?.url || '',
    date: firstDate(work),
    hasDescription: hasRealDescription(work),
    sourceName: 'Wellcome Collection',
  }
}

const pick = (list, value) => list.find((o) => o.value === value)

// The whole result list for one search: without duplicates, works with a description first
// (inside each group the API's best-match order stays). Cached small, for the whole tab.
// bySubject: works filed under exactly this subject (e.g. "Helminths") instead of a text search.
async function loadList(text, era, signal, bySubject = false) {
  const key = `${bySubject ? 'subject:' : ''}${text}|${era?.value || ''}`
  if (listMemory.has(key)) return listMemory.get(key)
  const cached = lists.read(key)
  if (cached) {
    listMemory.set(key, cached)
    return cached
  }

  const params = new URLSearchParams({
    // A comma separates several subjects in this filter, so a label with a comma goes in quotes.
    [bySubject ? 'subjects.label' : 'query']: bySubject ? `"${text.replace(/"/g, '')}"` : text,
    pageSize: String(PAGE_SIZE),
    'items.locations.license': ALLOWED.join(','),
    'items.locations.locationType': 'iiif-image',
    include: 'contributors,production',
  })
  if (era) {
    // The API takes no years before 0001, so "Senovė" sets only the end date.
    if (era.dateBegin > 0) params.set('production.dates.from', `${year(era.dateBegin)}-01-01`)
    params.set('production.dates.to', `${year(era.dateEnd)}-12-31`)
  }

  const works = []
  let total = 0
  for (let page = 1; page <= MAX_PAGES; page++) {
    params.set('page', String(page))
    // One request after another (not all at once), to be gentle with the API.
    // Raw answers stay in memory only; the small finished list is what we cache.
    const found = await getJson(`${BASE}/works?${params}`, signal, { persist: false })
    total = found.totalResults || 0
    works.push(...(found.results || []))
    if (!found.nextPage) break
  }

  const seenTitles = new Set()
  const seenImages = new Set()
  const unique = []
  for (const work of works) {
    const thumb = allowedThumbnail(work)
    if (!thumb) continue
    const tKey = titleKey(cleanTitle(work))
    const iKey = iiifId(thumb)
    // Same title or same picture = a duplicate for the visitor; the best-matching one stays.
    if (seenTitles.has(tKey) || seenImages.has(iKey)) continue
    seenTitles.add(tKey)
    seenImages.add(iKey)
    unique.push(toExhibit(work))
  }
  const items = [...unique.filter((i) => i.hasDescription), ...unique.filter((i) => !i.hasDescription)]
  const list = { items, capped: total > works.length, withDescription: items.filter((i) => i.hasDescription).length }
  listMemory.set(key, list)
  lists.write(key, list)
  return list
}

// Search Wellcome works with an allowed picture license.
// filters: { era } (the only filter Wellcome can apply for us)
// subject (optional): works filed under this subject instead of a text search ("similar exhibits").
export async function searchWellcome(query, { limit = 18, offset = 0, filters = {}, subject = '', signal } = {}) {
  const bySubject = Boolean(subject)
  const text = (bySubject ? subject : query || '').trim().slice(0, 100) || WELLCOME_THEMES[0].q
  const list = await loadList(text, pick(WELLCOME_ERAS, filters.era), signal, bySubject)
  const total = list.items.length
  return {
    total,
    items: list.items.slice(offset, offset + limit),
    hasMore: offset + limit < total,
    note: [
      list.withDescription > 0 && `${list.withDescription} su aprašymu rodomi pirmi`,
      'pasikartojimai praleisti',
      list.capped && `imami ${MAX_PAGES * PAGE_SIZE} labiausiai atitinkantys įrašai`,
    ].filter(Boolean).join(', '),
  }
}

// "Ar žinojai?" candidates: up to 100 works of a theme that have an allowed picture, with their
// description as plain-text paragraphs. Wellcome's catalogue data (the descriptions) is CC0.
// Duplicate titles are dropped (one album gives many works with the same text).
export async function loadWellcomeDescribed(theme, { signal } = {}) {
  const params = new URLSearchParams({
    query: theme.q,
    pageSize: String(PAGE_SIZE),
    'items.locations.license': ALLOWED.join(','),
    'items.locations.locationType': 'iiif-image',
    include: 'contributors,production',
  })
  const found = await getJson(`${BASE}/works?${params}`, signal, { persist: false })
  const seen = new Set()
  const out = []
  for (const work of found.results || []) {
    if (!allowedThumbnail(work) || !hasRealDescription(work)) continue
    const key = titleKey(cleanTitle(work))
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      item: toExhibit(work),
      paragraphs: htmlToParagraphs(work.description),
      textCredit: {
        name: 'Wellcome Collection', url: `https://wellcomecollection.org/works/${encodeURIComponent(work.id)}`,
        license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      },
    })
  }
  return out
}

// Full data for the exhibit page, by Wellcome work id (e.g. "txe7w3sc").
// Returns null when the work doesn't exist.
export async function getWellcomeObject(workId, { signal } = {}) {
  if (!/^[a-z0-9]{8}$/.test(String(workId))) return null
  let work
  try {
    work = await getJson(`${BASE}/works/${workId}?include=production,genres,subjects,contributors,identifiers`, signal)
  } catch (err) {
    if (err.kind === 'missing') return null
    throw err
  }
  if (!work?.id) return null

  const base = toExhibit(work)
  const loc = allowedThumbnail(work)
  const id = iiifId(loc)
  const record = work
  const places = (work.production || []).flatMap((p) => (p.places || []).map((d) => d.label)).filter(Boolean)
  // A description paragraph that only repeats the title tells nothing new.
  const titleText = titleKey(base.title)
  const usefulDescription = htmlToParagraphs(work.description || '').filter((p) => titleKey(p) !== titleText)

  return {
    ...base,
    // Only pictures with an allowed license are ever shown (our content rule).
    isPublicDomain: Boolean(loc),
    hasImage: Boolean(id),
    pictures: id ? [{ small: iiifUrl(id, '!1000,1000'), large: iiifUrl(id, '!2400,2400'), view: iiifUrl(id, '!1600,1600') }] : [],
    alt: '',
    artist: contributorNames(record).join('; '),
    objectName: (record.genres || []).map((g) => g.label).filter(Boolean).slice(0, 2).join(', '),
    artistBio: '',
    culture: '',
    country: '',
    place: places.join('; '),
    period: '',
    medium: '',
    dimensions: '',
    classification: '',
    department: '',
    creditLine: '', // the image credit is shown in the credits box instead
    // Wellcome's own number for pictures ("28949i") or for photographed items ("L0033790").
    accessionNumber: ['iconographic-number', 'miro-image-number']
      .map((type) => (work?.identifiers || []).find((i) => i.identifierType?.id === type)?.value)
      .find(Boolean) || '',
    gallery: '',
    isHighlight: false,
    tags: (record.subjects || []).map((s) => s.label).filter(Boolean).slice(0, 8),
    wikidataId: '',
    curatorText: usefulDescription,
    funFact: '',
    // How this page names things for this source:
    idLabel: 'Katalogo nr.',
    curatorTitle: 'Muziejaus katalogo aprašymas',
    textCredit: { label: 'Aprašymo tekstas', name: 'Wellcome Collection katalogas', url: base.source_url, license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    imageCredit: [loc?.credit, contributorNames(record)[0]].filter(Boolean).join(' · '),
    licenseNote: WELLCOME_LICENSES[loc?.license?.id]?.free
      ? 'galima laisvai naudoti, nurodant šaltinį.'
      : 'galima naudoti, būtina nurodyti autorių, šaltinį ir licenciją.',
  }
}

export function wellcomeErrorText(kind) {
  if (kind === 'offline') return 'Nėra interneto ryšio. Kai ryšys grįš, bandysime iš naujo patys.'
  if (kind === 'blocked') return 'Wellcome Collection laikinai riboja užklausas. Pabandykite po minutės.'
  return 'Wellcome Collection šiuo metu neatsako. Pabandykite dar kartą po kelių akimirkų.'
}
