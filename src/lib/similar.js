import { MET_THEMES, searchMet } from '../sources/met.js'
import { CMA_THEMES, searchCma } from '../sources/cma.js'
import { WELLCOME_THEMES, searchWellcome } from '../sources/wellcome.js'
import { searchInat } from '../sources/inaturalist.js'
import { loadCommonsFiles } from '../sources/museums.js'
import { ILLUSIONS } from '../illusions/list.js'

// "Similar exhibits" for the email Zapier sends after a save (museum_items.similar_items).
// Found when the visitor presses "Išsaugoti", in the same source as the saved exhibit, using
// what the exhibit is (its type, culture, subject or genus). Only exhibits the catalog may show
// come back (the search functions already keep only allowed licenses with a picture).

export const SIMILAR_COUNT = 5
const SEARCH = { met: searchMet, cma: searchCma, wellcome: searchWellcome, inat: searchInat }
const THEMES = { met: MET_THEMES, cma: CMA_THEMES, wellcome: WELLCOME_THEMES }
const SOURCE_NAME = {
  met: 'The Met', cma: 'Cleveland Museum of Art', wellcome: 'Wellcome Collection', inat: 'iNaturalist',
  local: 'Oddity Cabinet',
}
const TIME_LIMIT_MS = 10000 // saving never waits longer than this for suggestions

// "Mask (Gigaku); wood" -> "Mask"; "Japan, Nara period" -> "Japan"
const firstPart = (text) => (text || '').split(/[;,(&:]/)[0].trim().slice(0, 60)

// How many results one search asks for. The Met loads every object separately (and blocks
// many requests), so it gets few; the others come in one request.
const LIMIT = { met: 12, cma: 30, wellcome: 30, inat: 30 }

// Searches to try, most specific first; the next one is used only if there are fewer than 5.
// Each search is [query text, extra options].
// hint = what the visitor searched in the catalog ("tapeworm", "mermaid"): the last fallback,
// still on topic, unlike a picture genre ("Engravings") or a loose text search.
function searches(item, hint) {
  const byHint = hint && hint.length >= 3 ? [[hint.slice(0, 100), {}]] : []
  if (item.source === 'inat') {
    // The same genus, then the same family, then the next groups up (by taxon id: a name
    // search also finds look-alike names, e.g. "Antennarius" found the crab "Romaleon antennarium").
    return [...(item.relatedTaxa || []).map((id) => ['', { taxonId: id }]), ...byHint]
  }
  const tags = (item.tags || []).map((t) => (typeof t === 'string' ? t : t.term)).filter(Boolean)
  if (item.source === 'wellcome') {
    // Works filed under the same subjects first: the most exact match. Few of them have an
    // allowed picture license, so a text search for the subject fills up (mostly on topic,
    // but looser: "Helminths" also found an aerial view of St Pancras), then the catalog search.
    const bySubject = tags.slice(0, 2).map((s) => ['', { subject: s.slice(0, 100) }])
    const byText = tags[0] ? [[firstPart(tags[0]), {}]] : []
    const { byTheme, byTitle } = fallbacks(item, tags, hint)
    return [...bySubject, ...byText, ...byHint, ...byTheme, ...byTitle]
  }
  const type = firstPart(item.objectName)
  const culture = firstPart(item.culture)
  const list = [type && culture ? `${culture} ${type}` : '', type, firstPart(tags[0])]
  const byType = [...new Set(list.filter((q) => q && q.length >= 3))].slice(0, 2).map((q) => [q, {}])
  // A theme named in the title goes FIRST here: an object type ("Painting") is far too broad
  // ("Memento Mori" got a race track), while the theme is exactly what the exhibit shows.
  const { byTheme, byTitle } = fallbacks(item, tags, hint)
  return [...byTheme, ...byType, ...byHint, ...byTitle]
}

// Extra searches, so there are 5 even when the ones above find fewer (half of the Wellcome
// works have no subjects; an exhibit opened from an email link has no catalog search):
// byTheme: one of our catalog themes named in the title ("A mummy brought from Egypt" ->
//   "mummy"), which stays on topic;
// byTitle: the title itself, cut to its first part ("Instruments for trepanning, 18th
//   century" -> "Instruments for trepanning"): looser, so it always comes last.
function fallbacks(item, tags, hint) {
  const words = ` ${[item.title, item.objectName, ...tags].join(' ').toLowerCase()} `
  const theme = (THEMES[item.source] || [])
    .filter((t) => !t.type) // "Miscellaneous" is a CMA type filter, not a word to look for
    .map((t) => t.q)
    .sort((a, b) => b.length - a.length) // the most specific theme first
    .find((q) => new RegExp(`[^a-z]${q.replace(/(es|s|y)$/, '')}`).test(words))
  const title = (item.title || '').split(/[.;,(&:[]/)[0].trim().slice(0, 80)
  // Never repeat a search: the visitor's catalog search, the theme and the title can be the same words.
  const used = new Set([titleKey(hint)])
  const once = (q) => {
    if (!q || q.length < 4 || used.has(titleKey(q))) return []
    used.add(titleKey(q))
    return [[q, {}]]
  }
  const byTheme = once(theme)
  return { byTheme, byTitle: once(title) }
}

const titleKey = (t) => (t || '').toLowerCase().replace(/\s+/g, ' ').trim()

// Returns up to `count` exhibits: [{ source, external_id, title, source_url, image_url, license, sourceName }].
// The email uses only title + source_url; "Susiję eksponatai" (components/RelatedExhibits.jsx) shows cards.
// `exclude`: "source:external_id" keys not to suggest (exhibits already on the visitor's path).
// Never throws: no suggestions is fine.
export async function findSimilar(item, { hint = '', count = SIMILAR_COUNT, exclude = [], signal } = {}) {
  if (item?.source === 'local') return similarIllusions(item, count, exclude, signal)
  const search = SEARCH[item?.source]
  if (!search) return []
  const controller = new AbortController()
  const stop = () => controller.abort()
  signal?.addEventListener('abort', stop)
  const timer = setTimeout(stop, TIME_LIMIT_MS)

  const found = []
  const skip = exclude.filter((k) => k.startsWith(`${item.source}:`)).map((k) => k.slice(item.source.length + 1))
  const seen = new Set([String(item.external_id), titleKey(item.title), ...skip])
  try {
    for (const [q, extra] of searches(item, String(hint || '').trim())) {
      const { items } = await search(q, { limit: LIMIT[item.source], offset: 0, ...extra, signal: controller.signal })
      for (const other of items || []) {
        const id = String(other.external_id)
        const key = titleKey(other.title)
        // "1950.86.b" is a part of the same object as "1950.86" (CMA): not a different exhibit.
        const partOfSelf = id.startsWith(`${item.external_id}.`) || String(item.external_id).startsWith(`${id}.`)
        if (seen.has(id) || seen.has(key) || partOfSelf || !other.source_url) continue
        seen.add(id)
        seen.add(key)
        found.push({
          source: item.source, external_id: id, title: other.title, source_url: other.source_url,
          image_url: other.image_url || null, license: other.license || null,
          sourceName: other.sourceName || SOURCE_NAME[item.source],
        })
        if (found.length >= count) return found
      }
    }
  } catch (err) {
    if (!controller.signal.aborted) console.warn('Similar exhibits skipped:', err)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
  return found
}

// Plain text for the email (the column holds at most 2000 characters):
// "1. Mask of a Young Boy (Cleveland Museum of Art)\n   https://<our site>/eksponatas/cma/…"
export function similarText(list, source) {
  if (!list.length) return null
  const name = SOURCE_NAME[source] || source
  let text = ''
  list.forEach((s, i) => {
    const entry = `${i + 1}. ${String(s.title).slice(0, 150)} (${name})\n   ${ourPageUrl(s)}`
    // Whole entries only: a cut-off link would be broken in the email.
    const next = text ? `${text}\n${entry}` : entry
    if (next.length <= 2000) text = next
  })
  return text || null
}

// The email links lead to OUR exhibit page (picture, description, source, saving), not to
// the museum's site; the museum is linked from there. The address is the site the visitor
// saved on: the Vercel address in production, localhost while testing.
function ourPageUrl(s) {
  const path = s.source === 'local'
    ? `/iliuzijos/${encodeURIComponent(s.external_id)}`
    : `/eksponatas/${s.source}/${encodeURIComponent(s.external_id)}`
  return window.location.origin + path
}

// Cards for the email with pictures (museum_items.similar_cards, at most 5).
// The database turns them into HTML itself (similar_html) and drops anything that isn't a
// plain https:// address (or http://localhost while testing), so here we only shape the data. Pictures of our own illusions have
// site-relative paths ("/illusions/ouchi.png"): made absolute so an email can load them.
// SVG pictures are left out: Gmail doesn't show SVG.
export function similarCards(list) {
  if (!list.length) return null
  const absolute = (url) => {
    try { return new URL(url, window.location.origin).href } catch { return null }
  }
  return list.slice(0, SIMILAR_COUNT).map((s) => {
    const image = s.image_url ? absolute(s.image_url) : null
    return {
      title: String(s.title || '').slice(0, 150),
      url: ourPageUrl(s),
      image: image && !/\.svg($|\?)/i.test(image) ? image : null,
    }
  })
}

// Illusions are our own, so "similar" = other illusions of this site: same kind first.
// Picture of each: its classic Wikimedia Commons picture (the same one its page shows and saves;
// all of them in ONE request, Commons limits bursts), else our own drawing (Ouchi).
// If Commons does not answer in time, the illusions come back without pictures.
async function similarIllusions(item, count = SIMILAR_COUNT, exclude = [], signal) {
  const self = ILLUSIONS.find((i) => i.id === item.external_id)
  const chosen = ILLUSIONS.filter((i) => i.id !== item.external_id && !exclude.includes(`local:${i.id}`))
    .sort((a, b) => Number(b.category === self?.category) - Number(a.category === self?.category))
    .slice(0, count)

  let pictures = new Map()
  const timeout = AbortSignal.timeout(TIME_LIMIT_MS)
  try {
    // width 480 = the same thumbnails as the illusion list, often already in the browser cache.
    pictures = await loadCommonsFiles(chosen.map((i) => i.commons), {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      width: 480,
    })
  } catch (err) {
    if (!signal?.aborted) console.warn('Similar illusion pictures skipped:', err)
  }

  return chosen.map((i) => {
    const pic = pictures.get(i.commons)
    return {
      source: 'local',
      external_id: i.id,
      title: i.title,
      source_url: `${window.location.origin}/iliuzijos/${i.id}`,
      image_url: pic?.thumb || i.image || null,
      license: pic?.license || null,
      sourceName: SOURCE_NAME.local,
    }
  })
}
