// Wikipedia + Wikidata: free, no key, CORS enabled. Text license: CC BY-SA 4.0 (must credit + link).
// The Met API has no description text. We show a Wikipedia text only when it is about
// this exhibit or very close to it; general texts ("what is a mask", "Japanese art")
// were tried and dropped, because they said nothing about the object itself.
import { createSessionCache } from '../lib/sessionCache.js'

const WIKI = 'https://en.wikipedia.org/api/rest_v1/page/summary/'
const WIKI_API = 'https://en.wikipedia.org/w/api.php'
const WIKIDATA = 'https://www.wikidata.org/w/api.php'
const TIMEOUT_MS = 8000
// Wikimedia asks browser apps to identify themselves; a generic name, no personal data.
const HEADERS = { 'Api-User-Agent': 'OddityCabinet/0.1 (student project)' }
const store = createSessionCache('wiki:v1:')
const memory = new Map()

async function getJson(url, signal) {
  if (memory.has(url)) return memory.get(url)
  const cached = store.read(url)
  if (cached !== undefined) {
    memory.set(url, cached)
    return cached
  }
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  const res = await fetch(url, { headers: HEADERS, signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
  // 404 = no such article: remember "nothing" so we don't ask again.
  const data = res.status === 404 ? null : res.ok ? await res.json() : undefined
  if (data === undefined) throw new Error(`Wikipedia ${res.status}`)
  memory.set(url, data)
  store.write(url, data)
  return data
}

// Only real articles: skip disambiguation pages ("Ring may refer to…") and empty ones.
async function summary(title, signal) {
  const s = await getJson(WIKI + encodeURIComponent(title.replace(/ /g, '_')), signal)
  if (!s || s.type !== 'standard' || !s.extract) return null
  return {
    title: s.title,
    // Plain text only (we never insert Wikipedia HTML into the page).
    text: s.extract,
    url: s.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(s.title)}`,
  }
}

// Words that say nothing about what the object is.
const STOP = new Set(['of', 'and', 'the', 'with', 'in', 'for', 'a', 'an', 'pair', 'case', 'fragment', 'part', 'set'])

// The word that names the object: "Amulet, Cobra" -> "Amulet"; "Isis amulet" -> "amulet".
function mainWord(objectName) {
  const head = (objectName || '').split(/[;,(&]/)[0].trim()
  const words = head.split(/[\s-]+/).filter((w) => w.length > 2 && !STOP.has(w.toLowerCase()))
  return words.at(-1) || ''
}

// Letters only, lowercase: "Yupʼik" and "Yup'ik" both become "yupik".
const letters = (s) => (s || '').normalize('NFD').toLowerCase().replace(/[^a-z]/g, '')
// First 5 letters are enough to match "Yupʼik" with "Yup'ik" or "masks" with "mask".
const stem = (s) => letters(s).slice(0, 5)

// Wikipedia full-text search; returns the top titles.
async function search(text, signal) {
  const params = new URLSearchParams({
    action: 'query', list: 'search', srsearch: text, srlimit: '3', srnamespace: '0', format: 'json', origin: '*',
  })
  const res = await getJson(`${WIKI_API}?${params}`, signal)
  return (res?.query?.search || []).map((s) => s.title)
}

// Search can return loosely related pages ("Japanese mask" -> "The Vermilion Mask"),
// so a result is used only if its title contains every required word stem.
async function searchStrict(text, mustContain, signal) {
  const stems = mustContain.map(stem).filter((s) => s.length >= 4)
  if (stems.length !== mustContain.length) return null
  for (const title of await search(text, signal)) {
    const t = letters(title)
    if (stems.every((s) => t.includes(s))) {
      const s = await summary(title, signal)
      if (s) return s
    }
  }
  return null
}

// Returns [] or one block { kind, title, text, url, term }:
//   own         = article about this very exhibit (via its Wikidata ID), e.g. "Siren (bronze sculpture)"
//   cultureType = this kind of object in this exact culture, e.g. "Yupʼik masks"
// Never throws for "not found"; network errors are thrown so the page can just skip the block.
//   species     = the article about this species (iNaturalist gives its address or the Latin name)
//   genus       = no species article: the article about its genus, e.g. "Ophiocordyceps"
export async function findDescriptions({ wikidataId, objectName, culture, wikipediaTitle, wikipediaGenus }, { signal } = {}) {
  if (wikipediaTitle) {
    const species = await summary(wikipediaTitle.slice(0, 200), signal)
    if (species) return [{ kind: 'species', term: '', ...species }]
    const genus = wikipediaGenus ? await summary(wikipediaGenus.slice(0, 100), signal) : null
    return genus ? [{ kind: 'genus', term: wikipediaGenus, ...genus }] : []
  }
  if (/^Q\d+$/.test(wikidataId || '')) {
    const params = new URLSearchParams({
      action: 'wbgetentities', ids: wikidataId, props: 'sitelinks', sitefilter: 'enwiki', format: 'json', origin: '*',
    })
    const wd = await getJson(`${WIKIDATA}?${params}`, signal)
    const article = wd?.entities?.[wikidataId]?.sitelinks?.enwiki?.title
    if (article) {
      const own = await summary(article, signal)
      if (own) return [{ kind: 'own', term: '', ...own }]
    }
  }

  // "Yup'ik, Native American" -> "Yup'ik". Culture only, never the country:
  // "Mexico mask" finds modern folk art, wrong for a 3000-year-old Tlatilco mask.
  const cultureName = (culture || '').split(/[,;(–]| or /)[0].trim()
  const typeTerm = mainWord(objectName)
  if (cultureName && typeTerm) {
    const close = await searchStrict(`${cultureName} ${typeTerm}`, [cultureName, typeTerm], signal)
    if (close) return [{ kind: 'cultureType', term: `${cultureName} ${typeTerm}`, ...close }]
  }
  return []
}

// The Lithuanian Wikipedia article on the same topic as an English one (via its language links),
// for the "Versti į lietuvių" button: a real Lithuanian text is better than a machine translation.
// Returns { title, text, url } or null (no Lithuanian article). Same license: CC BY-SA 4.0.
const LT_WIKI = 'https://lt.wikipedia.org/api/rest_v1/page/summary/'
export async function findLithuanianArticle(enTitle, { signal } = {}) {
  const params = new URLSearchParams({
    action: 'query', titles: String(enTitle).slice(0, 200), prop: 'langlinks', lllang: 'lt',
    redirects: '1', format: 'json', origin: '*',
  })
  const res = await getJson(`${WIKI_API}?${params}`, signal)
  const page = Object.values(res?.query?.pages || {})[0]
  const ltTitle = page?.langlinks?.[0]?.['*']
  if (!ltTitle) return null
  const s = await getJson(LT_WIKI + encodeURIComponent(ltTitle.replace(/ /g, '_')), signal)
  if (!s || s.type !== 'standard' || !s.extract) return null
  return {
    title: s.title,
    text: s.extract,
    url: s.content_urls?.desktop?.page || `https://lt.wikipedia.org/wiki/${encodeURIComponent(s.title)}`,
  }
}
