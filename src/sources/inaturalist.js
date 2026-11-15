// iNaturalist API: free, no key, CORS enabled. Docs: https://api.inaturalist.org/v1/docs/
// Not a museum: real observations of strange living things, photographed by people in nature.
// Every PHOTO has its own license chosen by its author. We ask only for allowed licenses and
// check each photo again here. Allowed: cc0, cc-by, cc-by-sa. Never shown: cc-by-nc*, cc-by-nd*
// and "all rights reserved" (license_code null).
// Privacy: we never show where an observation was made (place_guess can hold a street or
// postcode) or the observer's own description; only the observer's public name for the credit.
// iNaturalist asks apps to stay around 1 request per second: one request per catalog page,
// answers cached for the whole tab.

import { createApiClient } from '../lib/apiClient.js'
import { htmlToParagraphs } from '../lib/htmlText.js'

const BASE = 'https://api.inaturalist.org/v1'
const getJson = createApiClient('iNaturalist API', { cachePrefix: 'inat:v1:', timeoutMs: 15000 })

export const INAT_LICENSES = {
  cc0: { label: 'Viešasis domenas (CC0)', url: 'https://creativecommons.org/publicdomain/zero/1.0/', free: true },
  'cc-by': { label: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/deed.lt', free: false },
  'cc-by-sa': { label: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.lt', free: false },
}
const ALLOWED = Object.keys(INAT_LICENSES)

// Strange and a bit creepy living things. `ids` are iNaturalist taxon ids (looked up 2026-11-11);
// several ids in one theme are searched together. Counts = research-grade with allowed photos.
// Left out: axolotl, aye-aye, naked mole-rat (almost all photos are from zoos or aquariums, and
// iNaturalist never marks captive animals "research grade"), vampire squid, tongue-eating louse (0).
export const INAT_THEMES = [
  { q: 'zombie-fungi', ids: '179205', label: 'Zombių grybai' }, // Ophiocordyceps ~800
  { q: 'zombie-snail', ids: '123952', label: 'Sraigių zombintojai' }, // Leucochloridium ~50
  { q: 'carnivorous-plants', ids: '52666,52646,51937', label: 'Mėsėdžiai augalai' }, // flytrap, pitcher plants, sundews
  { q: 'corpse-flowers', ids: '62194,311268', label: 'Lavoninės gėlės' }, // titan arum, Hydnora
  { q: 'devils-fingers', ids: '51135,381310', label: 'Velnio pirštai' }, // Clathrus archeri, Aseroe rubra
  { q: 'dead-mans-fingers', ids: '58698', label: 'Mirusiojo pirštai' }, // Xylaria polymorpha
  { q: 'bleeding-tooth', ids: '154949', label: 'Kraujuojantis grybas' }, // Hydnellum peckii
  { q: 'anglerfish', ids: '61542', label: 'Jūrų velniai' }, // Lophiiformes
  { q: 'dragonfish', ids: '85547', label: 'Gelmių drakonžuvės' }, // Stomiiformes
  { q: 'hagfish', ids: '49099', label: 'Miksinos' }, // Myxini
  { q: 'vampire-bat', ids: '41168', label: 'Vampyrai' }, // Desmodus rotundus
  { q: 'star-nosed-mole', ids: '47056', label: 'Žvaigždenosis kurmis' }, // Condylura cristata ~180
  { q: 'slime-molds', ids: '47685', label: 'Gleivūnai' }, // Mycetozoa ~19 000
  { q: 'blue-dragon', ids: '50498', label: 'Mėlynasis drakonas' }, // Glaucus atlanticus ~86
  { q: 'orchid-mantis', ids: '460388', label: 'Orchidėjinė maldininkė' }, // Hymenopus coronatus ~48
  { q: 'glass-frogs', ids: '21218', label: 'Stiklinės varlės' }, // Centrolenidae
  { q: 'leaf-tailed-geckos', ids: '33516', label: 'Lapauodegiai gekonai' }, // Uroplatus
  { q: 'man-o-war', ids: '117302', label: 'Portugališkas karo laivas' }, // Physalia physalis
]
// The API refuses to go deeper than 10 000 results.
const MAX_RESULTS = 10000

// Only iNaturalist's own photo servers; "square" (75 px) becomes the size we want.
const PHOTO_HOSTS = ['https://inaturalist-open-data.s3.amazonaws.com/', 'https://static.inaturalist.org/']
function photoUrl(photo, size) {
  const url = photo?.url || ''
  if (!PHOTO_HOSTS.some((h) => url.startsWith(h))) return ''
  return url.replace(/\/square\.(jpe?g|png|gif)/i, `/${size}.$1`)
}
const allowedPhotos = (obs) => (obs.photos || []).filter((p) => ALLOWED.includes(p.license_code) && photoUrl(p, 'medium'))

// "Paprastoji musmirė (Amanita muscaria)"; English name if there is no Lithuanian one.
function taxonTitle(taxon) {
  if (!taxon) return 'Nežinomas organizmas'
  const common = taxon.preferred_common_name || taxon.english_common_name || ''
  return common && common !== taxon.name ? `${common} (${taxon.name})` : taxon.name
}
const observerName = (obs) => obs.user?.name || obs.user?.login || ''

// Turn an observation into our common exhibit shape (same fields as museum_items).
export function toExhibit(obs) {
  const photo = allowedPhotos(obs)[0]
  const lic = INAT_LICENSES[photo?.license_code]
  return {
    type: 'oddity',
    source: 'inat',
    external_id: String(obs.id),
    title: taxonTitle(obs.taxon).slice(0, 300),
    image_url: photo ? photoUrl(photo, 'medium') : null,
    source_url: `https://www.inaturalist.org/observations/${Number(obs.id)}`,
    license: lic?.label || '',
    creator: observerName(obs) || null,
    // Extra fields for display only (not saved to the database):
    licenseUrl: lic?.url || '',
    date: obs.observed_on || '',
    sourceName: 'iNaturalist',
  }
}

// Search observations: a theme searches its taxa, anything else searches species names.
// No filters: museum filters (era, material) mean nothing for living things.
// taxonId (optional): search one taxon and everything under it, e.g. a genus (used for "similar exhibits").
export async function searchInat(query, { limit = 18, offset = 0, taxonId = null, signal } = {}) {
  const theme = /^\d{1,9}$/.test(String(taxonId)) ? { ids: String(taxonId) } : INAT_THEMES.find((t) => t.q === query)
  const params = new URLSearchParams({
    photo_license: ALLOWED.join(','),
    quality_grade: 'research', // identification confirmed by the community
    photos: 'true',
    per_page: String(limit),
    page: String(Math.floor(offset / limit) + 1),
    order_by: 'votes', // the most liked observations first: usually the best photos
    locale: 'lt', // Lithuanian species names where iNaturalist has them
  })
  if (theme) params.set('taxon_id', theme.ids)
  else {
    params.set('q', (query || '').trim().slice(0, 100))
    params.set('search_on', 'names')
  }
  if (offset >= MAX_RESULTS) return { total: MAX_RESULTS, items: [], hasMore: false }

  const found = await getJson(`${BASE}/observations?${params}`, signal)
  const total = Math.min(found.total_results || 0, MAX_RESULTS)
  const items = (found.results || []).filter((o) => allowedPhotos(o).length > 0).map(toExhibit)
  return { total, items, hasMore: offset + limit < total }
}

// "Ar žinojai?" candidates: the theme's most liked observations, each with the Wikipedia summary
// of the theme's taxon (iNaturalist includes it in /taxa; the text is Wikipedia's, CC BY-SA).
// The summary is about the species (or genus), so it is always about the exhibit itself.
export async function loadInatDescribed(theme, { signal } = {}) {
  if (!/^[\d,]{1,60}$/.test(theme.ids)) return []
  const taxa = await getJson(`${BASE}/taxa/${theme.ids}?locale=en`, signal)
  // A theme can hold several taxa (e.g. two "devil's fingers" fungi). The photos are searched
  // for the same taxon as the text, so a photo never gets another species' description.
  const withText = (taxa.results || []).filter((t) => t.wikipedia_summary && wikipediaTitle(t.wikipedia_url))
  const taxon = withText[Math.floor(Math.random() * withText.length)]
  if (!taxon) return []
  const article = wikipediaTitle(taxon.wikipedia_url)
  const textCredit = {
    name: `Wikipedia, „${article}“`, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(article.replace(/ /g, '_'))}`,
    license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.lt',
  }
  const paragraphs = htmlToParagraphs(taxon.wikipedia_summary)
  const found = await searchInat('', { limit: 30, offset: 0, taxonId: taxon.id, signal })
  return found.items.map((item) => ({ item, paragraphs, textCredit, checkTitle: false }))
}

// "https://en.wikipedia.org/wiki/Star-nosed_mole" -> "Star-nosed mole" (English Wikipedia only).
function wikipediaTitle(url) {
  const m = /^https?:\/\/en\.wikipedia\.org\/wiki\/([^?#]+)$/.exec(url || '')
  if (!m) return ''
  try {
    return decodeURIComponent(m[1]).replace(/_/g, ' ')
  } catch {
    return ''
  }
}

const RANKS = {
  species: 'rūšis', subspecies: 'porūšis', genus: 'gentis', family: 'šeima', order: 'būrys', complex: 'rūšių kompleksas',
}
const GROUPS = {
  Fungi: 'Grybai', Plantae: 'Augalai', Animalia: 'Gyvūnai', Mammalia: 'Žinduoliai', Aves: 'Paukščiai',
  Reptilia: 'Ropliai', Amphibia: 'Varliagyviai', Actinopterygii: 'Žuvys', Mollusca: 'Moliuskai',
  Arachnida: 'Voragyviai', Insecta: 'Vabzdžiai', Protozoa: 'Pirmuonys', Chromista: 'Chromistai',
}

// Full data for the exhibit page, by observation id (digits only). Null when it doesn't exist.
export async function getInatObject(id, { signal } = {}) {
  if (!/^\d{1,12}$/.test(String(id))) return null
  let found
  try {
    found = await getJson(`${BASE}/observations/${id}?locale=lt`, signal)
  } catch (err) {
    if (err.kind === 'missing') return null
    throw err
  }
  const obs = found?.results?.[0]
  if (!obs) return null

  const base = toExhibit(obs)
  const photos = allowedPhotos(obs)
  // All shown photos share the first one's license, so the credit below is right for each of them.
  const mainLicense = photos[0]?.license_code
  const shown = photos.filter((p) => p.license_code === mainLicense).slice(0, 5)
  const taxon = obs.taxon || {}
  const lic = INAT_LICENSES[mainLicense]

  return {
    ...base,
    isPublicDomain: shown.length > 0,
    hasImage: shown.length > 0,
    // original at iNaturalist is at most 2048 px, so the viewer can show it.
    pictures: shown.map((p) => {
      const large = photoUrl(p, 'original') || photoUrl(p, 'large')
      return { small: photoUrl(p, 'large'), large, view: large }
    }),
    alt: taxonTitle(taxon),
    artist: observerName(obs),
    objectName: [GROUPS[taxon.iconic_taxon_name], RANKS[taxon.rank]].filter(Boolean).join(', '),
    artistBio: '',
    culture: '',
    country: '',
    place: '',
    period: '',
    medium: '',
    dimensions: '',
    classification: taxon.name ? `${taxon.name}${RANKS[taxon.rank] ? ` (${RANKS[taxon.rank]})` : ''}` : '',
    department: '',
    creditLine: '',
    extraFacts: [
      { label: 'Grupė', value: GROUPS[taxon.iconic_taxon_name] || taxon.iconic_taxon_name || '' },
      { label: 'Patikimumas', value: 'Tyrimų lygio stebėjimas: rūšį patvirtino iNaturalist bendruomenė' },
    ],
    accessionNumber: String(obs.id),
    gallery: '',
    isHighlight: false,
    tags: [],
    wikidataId: '',
    // Description: the Wikipedia article about this species (loaded by the page, CC BY-SA).
    // Without a link from iNaturalist we try the scientific name, then the genus.
    wikipediaTitle: wikipediaTitle(taxon.wikipedia_url) || taxon.name || '',
    wikipediaGenus: /^[A-Z][a-z]+ /.test(taxon.name || '') ? taxon.name.split(' ')[0] : '',
    // The closest groups above this taxon, nearest first (e.g. genus, family, superfamily,
    // suborder), for "similar exhibits". A higher group is searched only while fewer than 5
    // are found: a small genus + family can hold just 3 other species (blue dragon).
    // ancestor_ids ends with the taxon itself.
    relatedTaxa: (taxon.ancestor_ids || []).slice(-5, -1).reverse(),
    curatorText: [],
    funFact: '',
    idLabel: 'Stebėjimo nr.',
    authorLabel: 'Stebėtojas',
    imageCredit: shown[0]?.attribution || observerName(obs),
    licenseNote: lic?.free
      ? 'galima laisvai naudoti, nurodant šaltinį.'
      : 'galima naudoti, būtina nurodyti autorių, šaltinį ir licenciją.',
  }
}

export function inatErrorText(kind) {
  if (kind === 'offline') return 'Nėra interneto ryšio. Kai ryšys grįš, bandysime iš naujo patys.'
  if (kind === 'blocked') return 'iNaturalist laikinai riboja užklausas. Pabandykite po minutės.'
  return 'iNaturalist šiuo metu neatsako. Pabandykite dar kartą po kelių akimirkų.'
}
