// "Atrasti": the daily discovery and the random exhibit.
import { ILLUSIONS } from '../illusions/list.js'
import { CMA_THEMES, loadCmaDescribed, searchCma } from '../sources/cma.js'
import { WELLCOME_THEMES, loadWellcomeDescribed, searchWellcome } from '../sources/wellcome.js'
import { INAT_THEMES, loadInatDescribed, searchInat } from '../sources/inaturalist.js'
import { aboutText } from './aboutText.js'
import { createSessionCache } from './sessionCache.js'

// ---------------------------------------------------------------
// "Ar žinojai?": a new exhibit every time the page is opened or reloaded.
// Each time a different museum than last time (CMA, Wellcome, iNaturalist), a random theme
// and a random exhibit of it. Only exhibits whose description has a part about the exhibit
// itself are used (see aboutText.js: no donors, purchases, catalogue notes). The Met is not
// used: it has no descriptions of its own, and it blocks addresses that send many requests.
// The fitting exhibits of each theme are cached for the tab, so a reload is usually instant.
// ---------------------------------------------------------------
const FACT_SOURCES = {
  cma: { themes: CMA_THEMES, load: loadCmaDescribed },
  wellcome: { themes: WELLCOME_THEMES, load: loadWellcomeDescribed },
  inat: { themes: INAT_THEMES, load: loadInatDescribed },
}
const factCache = createSessionCache('facts:v3:')

// The exhibits of one theme whose text fits (small: only what the card shows).
async function fittingExhibits(sourceId, theme, signal) {
  const key = `${sourceId}|${theme.q}`
  const cached = factCache.read(key)
  if (cached) return cached
  const list = (await FACT_SOURCES[sourceId].load(theme, { signal }))
    .map((c) => ({ ...c, text: aboutText(c.item.title, c.paragraphs, { checkTitle: c.checkTitle !== false }) }))
    .filter((c) => c.text && c.item.image_url)
    .map(({ item, text, textCredit }) => ({ item, text, textCredit, themeLabel: theme.label }))
  factCache.write(key, list)
  return list
}

// Returns { item, text, textCredit, themeLabel } or null when nothing fit (Empty state).
export async function getDiscovery({ signal } = {}) {
  const last = factCache.read('last') || {} // { source, key } shown last time in this tab
  const others = Object.keys(FACT_SOURCES).filter((s) => s !== last.source)
  // A different museum than last time first; the last one only if the others have nothing.
  const order = [...others.sort(() => Math.random() - 0.5), last.source].filter(Boolean)
  let lastError = null
  for (const sourceId of order) {
    const themes = [...FACT_SOURCES[sourceId].themes].sort(() => Math.random() - 0.5).slice(0, 3)
    for (const theme of themes) {
      let list
      try {
        list = await fittingExhibits(sourceId, theme, signal)
      } catch (err) {
        if (signal?.aborted) throw err
        console.warn(`"Ar žinojai?" from ${sourceId} failed:`, err)
        lastError = err
        break // this museum doesn't answer: try the next one
      }
      const fresh = list.filter((c) => `${c.item.source}:${c.item.external_id}` !== last.key)
      if (fresh.length === 0) continue
      const pick = randomOf(fresh)
      factCache.write('last', { source: sourceId, key: `${pick.item.source}:${pick.item.external_id}` })
      return pick
    }
  }
  if (lastError) throw lastError
  return null
}

// ---------------------------------------------------------------
// Random exhibit. Each oddity source takes a random theme and a random page of it; the answers
// are cached, so clicking again often costs no request at all. The Met is left out on purpose:
// a random button invites many clicks in a row, and the Met then blocks the address.
// ---------------------------------------------------------------
const randomOf = (list) => list[Math.floor(Math.random() * list.length)]
const randomInt = (max) => Math.floor(Math.random() * max) // 0 .. max-1

const PICKERS = {
  illusion: async () => {
    const ill = randomOf(ILLUSIONS)
    return { key: `local:${ill.id}`, illusion: ill }
  },
  cma: async (signal) => {
    const theme = randomOf(CMA_THEMES)
    let found = await searchCma(theme.q, { limit: 18, offset: 18 * randomInt(4), signal })
    if (found.items.length === 0) found = await searchCma(theme.q, { limit: 18, offset: 0, signal })
    return oddityPick(randomOf(found.items), theme.label)
  },
  wellcome: async (signal) => {
    const theme = randomOf(WELLCOME_THEMES)
    const found = await searchWellcome(theme.q, { limit: 1000, offset: 0, signal })
    return oddityPick(randomOf(found.items), theme.label)
  },
  inat: async (signal) => {
    const theme = randomOf(INAT_THEMES)
    let found = await searchInat(theme.q, { limit: 30, offset: 30 * randomInt(3), signal })
    if (found.items.length === 0) found = await searchInat(theme.q, { limit: 30, offset: 0, signal })
    return oddityPick(randomOf(found.items), theme.label)
  },
}

// card: what the catalog viewer needs to open the exhibit.
function oddityPick(item, themeLabel) {
  if (!item) return null
  return {
    key: `${item.source}:${item.external_id}`,
    themeLabel,
    item,
    card: { source: item.source, external_id: item.external_id, title: item.title, image_url: item.image_url },
  }
}

const SOURCES = {
  any: ['illusion', 'cma', 'wellcome', 'inat'],
  illusion: ['illusion'],
  oddity: ['cma', 'wellcome', 'inat'],
}

// Returns { key, illusion } or { key, item, card, themeLabel } for a random exhibit of the chosen
// kind ("any" | "illusion" | "oddity"). `avoid` = the previous pick's key, so the same exhibit
// doesn't come twice in a row. If one museum fails, another one is tried before giving up.
export async function pickRandom(kind = 'any', { avoid = '', signal } = {}) {
  const order = [...(SOURCES[kind] || SOURCES.any)].sort(() => Math.random() - 0.5)
  let lastError = null
  for (const source of order) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const pick = await PICKERS[source](signal)
        if (pick && pick.key !== avoid) return pick
      } catch (err) {
        if (signal?.aborted) throw err
        console.warn(`Random pick from ${source} failed:`, err)
        lastError = err
        break
      }
    }
  }
  throw lastError || new Error('Nothing found')
}
