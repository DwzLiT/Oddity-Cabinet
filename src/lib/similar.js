import { searchMet } from '../sources/met.js'
import { searchCma } from '../sources/cma.js'
import { searchWellcome } from '../sources/wellcome.js'
import { searchInat } from '../sources/inaturalist.js'
import { ILLUSIONS } from '../illusions/list.js'

// "Similar exhibits" for the email Zapier sends after a save (museum_items.similar_items).
// Found when the visitor presses "Išsaugoti", in the same source as the saved exhibit, using
// what the exhibit is (its type, culture, subject or genus). Only exhibits the catalog may show
// come back (the search functions already keep only allowed licenses with a picture).

export const SIMILAR_COUNT = 5
const SEARCH = { met: searchMet, cma: searchCma, wellcome: searchWellcome, inat: searchInat }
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
    // The same genus, then the same family (by taxon id: a name search also finds look-alike
    // names, e.g. "Antennarius" found the crab "Romaleon antennarium").
    return [...(item.relatedTaxa || []).map((id) => ['', { taxonId: id }]), ...byHint]
  }
  const tags = (item.tags || []).map((t) => (typeof t === 'string' ? t : t.term)).filter(Boolean)
  if (item.source === 'wellcome') {
    // Works filed under the same subjects first: the most exact match. Few of them have an
    // allowed picture license, so a text search for the subject fills up (mostly on topic,
    // but looser: "Helminths" also found an aerial view of St Pancras), then the catalog search.
    const bySubject = tags.slice(0, 2).map((s) => ['', { subject: s.slice(0, 100) }])
    const byText = tags[0] ? [[firstPart(tags[0]), {}]] : []
    return [...bySubject, ...byText, ...byHint]
  }
  const type = firstPart(item.objectName)
  const culture = firstPart(item.culture)
  const list = [type && culture ? `${culture} ${type}` : '', type, firstPart(tags[0])]
  const byType = [...new Set(list.filter((q) => q && q.length >= 3))].slice(0, 2).map((q) => [q, {}])
  return [...byType, ...byHint]
}

const titleKey = (t) => (t || '').toLowerCase().replace(/\s+/g, ' ').trim()

// Returns up to 5 exhibits: [{ title, source_url }]. Never throws: no suggestions is fine.
export async function findSimilar(item, { hint = '', signal } = {}) {
  if (item?.source === 'local') return similarIllusions(item)
  const search = SEARCH[item?.source]
  if (!search) return []
  const controller = new AbortController()
  const stop = () => controller.abort()
  signal?.addEventListener('abort', stop)
  const timer = setTimeout(stop, TIME_LIMIT_MS)

  const found = []
  const seen = new Set([String(item.external_id), titleKey(item.title)])
  try {
    for (const [q, extra] of searches(item, String(hint || '').trim())) {
      const { items } = await search(q, { limit: LIMIT[item.source], offset: 0, ...extra, signal: controller.signal })
      for (const other of items || []) {
        const id = String(other.external_id)
        const key = titleKey(other.title)
        if (seen.has(id) || seen.has(key) || !other.source_url) continue
        seen.add(id)
        seen.add(key)
        found.push({ title: other.title, source_url: other.source_url })
        if (found.length >= SIMILAR_COUNT) return found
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
// "1. Mask of a Young Boy (Cleveland Museum of Art)\n   https://…"
export function similarText(list, source) {
  if (!list.length) return null
  const name = SOURCE_NAME[source] || source
  let text = ''
  list.forEach((s, i) => {
    const entry = `${i + 1}. ${String(s.title).slice(0, 150)} (${name})\n   ${s.source_url}`
    // Whole entries only: a cut-off link would be broken in the email.
    const next = text ? `${text}\n${entry}` : entry
    if (next.length <= 2000) text = next
  })
  return text || null
}

// Illusions are our own, so "similar" = other illusions of this site: same kind first.
function similarIllusions(item) {
  const self = ILLUSIONS.find((i) => i.id === item.external_id)
  const others = ILLUSIONS.filter((i) => i.id !== item.external_id)
    .sort((a, b) => Number(b.category === self?.category) - Number(a.category === self?.category))
  return others.slice(0, SIMILAR_COUNT).map((i) => ({
    title: i.title,
    source_url: `${window.location.origin}/iliuzijos/${i.id}`,
  }))
}
