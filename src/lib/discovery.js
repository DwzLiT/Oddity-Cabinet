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
// A museum that is slow to answer doesn't hold the card up: after HEDGE_MS the next museum is
// asked too, and whichever brings a fitting exhibit first wins (the others are cancelled).
// ---------------------------------------------------------------
const FACT_SOURCES = {
  cma: { themes: CMA_THEMES, load: loadCmaDescribed },
  wellcome: { themes: WELLCOME_THEMES, load: loadWellcomeDescribed },
  inat: { themes: INAT_THEMES, load: loadInatDescribed },
}
const factCache = createSessionCache('facts:v3:')
const HEDGE_MS = 2500
const keyOf = (item) => `${item.source}:${item.external_id}`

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

// One museum: up to 3 random themes, the first with a fitting exhibit wins.
// Null when none fit; throws when the museum doesn't answer.
async function fromSource(sourceId, lastKey, signal) {
  const themes = [...FACT_SOURCES[sourceId].themes].sort(() => Math.random() - 0.5).slice(0, 3)
  for (const theme of themes) {
    const fresh = (await fittingExhibits(sourceId, theme, signal)).filter((c) => keyOf(c.item) !== lastKey)
    if (fresh.length > 0) return randomOf(fresh)
  }
  return null
}

// Returns { item, text, textCredit, themeLabel } or null when nothing fit (Empty state).
export async function getDiscovery({ signal } = {}) {
  if (signal?.aborted) throw signal.reason
  const last = factCache.read('last') || {} // { source, key } shown last time in this tab
  const others = Object.keys(FACT_SOURCES).filter((s) => s !== last.source)
  // A different museum than last time first; the last one only if the others have nothing.
  const order = [...others.sort(() => Math.random() - 0.5), last.source].filter(Boolean)
  const race = new AbortController() // cancels the museums still busy once one has answered
  const stop = () => race.abort(signal?.reason)
  signal?.addEventListener('abort', stop, { once: true })
  try {
    const found = await new Promise((resolve, reject) => {
      let started = 0
      let answered = 0
      let lastError = null
      let timer
      race.signal.addEventListener('abort', () => reject(race.signal.reason), { once: true })
      const askNext = () => {
        clearTimeout(timer)
        if (race.signal.aborted || started >= order.length) return
        const sourceId = order[started++]
        fromSource(sourceId, last.key, race.signal).then(
          (pick) => (pick ? resolve({ sourceId, pick }) : answeredOne()),
          (err) => {
            if (race.signal.aborted) return
            console.warn(`"Ar žinojai?" from ${sourceId} failed:`, err)
            lastError = err
            answeredOne()
          },
        )
        timer = setTimeout(askNext, HEDGE_MS) // still no answer by then: ask the next museum too
      }
      const answeredOne = () => {
        answered++
        if (answered === order.length) {
          if (lastError) reject(lastError)
          else resolve(null)
        } else if (answered === started) {
          askNext() // everyone asked so far had nothing: no reason to wait for the timer
        }
      }
      askNext()
    })
    if (!found) return null
    factCache.write('last', { source: found.sourceId, key: keyOf(found.pick.item) })
    return found.pick
  } finally {
    stop()
    signal?.removeEventListener('abort', stop)
  }
}

// ---------------------------------------------------------------
// The next "Ar žinojai?" is prepared in the background while the visitor looks at the current
// one, and kept in localStorage. A new window or the next visit then shows it at once instead
// of waiting for the museums. Only public museum data is stored there.
// React's development mode runs a component's setup twice; the second run of the same round
// gets the same card back instead of using up the next one.
// ---------------------------------------------------------------
const PREPARED_KEY = 'oddity:next-discovery:v1'
const PREPARED_MAX_AGE = 7 * 24 * 60 * 60 * 1000
let lastTaken = null // { round, at, data }
let preparing = false

// round: 0 for the page's first card, then +1 for every "Kitas atradimas".
export function takePreparedDiscovery(round = 0) {
  if (lastTaken && lastTaken.round === round && Date.now() - lastTaken.at < 3000) return lastTaken.data
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(PREPARED_KEY) || 'null')
    localStorage.removeItem(PREPARED_KEY) // every card is shown once
  } catch {
    return null // storage blocked or broken: just load one the normal way
  }
  const d = saved?.data
  const usable = d && typeof d.text === 'string' && FACT_SOURCES[d.item?.source]
    && typeof d.item.image_url === 'string' && d.item.image_url.startsWith('https://')
    && Date.now() - saved.at < PREPARED_MAX_AGE
  if (!usable) return null
  factCache.write('last', { source: d.item.source, key: keyOf(d.item) })
  lastTaken = { round, at: Date.now(), data: d }
  return d
}

export function prepareNextDiscovery() {
  if (preparing) return
  preparing = true
  // Wait a little, so the card on screen loads its own picture first.
  setTimeout(async () => {
    try {
      const data = await getDiscovery({ signal: AbortSignal.timeout(30000) })
      if (!data) return
      localStorage.setItem(PREPARED_KEY, JSON.stringify({ at: Date.now(), data }))
      const img = new Image() // warm the browser cache, so the picture appears at once too
      img.referrerPolicy = 'no-referrer'
      img.src = data.item.image_url
    } catch {
      // Not needed for anything on screen: the next visit simply loads a card the normal way.
    } finally {
      preparing = false
    }
  }, 1500)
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
