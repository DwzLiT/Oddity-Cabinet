// A short excerpt of a description that talks about the exhibit itself.
// Museum texts often talk about other things: who donated the work, when the museum bought it,
// which catalogue photo this is ("Related images: M0008471…"), or the artist's career.
// Those sentences are dropped. What is left must be long enough and must mention a word from
// the exhibit's title, otherwise the exhibit is not used for "Ar žinojai?".

// Sentences about the museum or the object's history, not about the object.
const OFF_TOPIC = new RegExp([
  'donor', 'donat', 'gift of', 'given by', 'bequest', 'bequeath', 'purchas', 'acquir', 'accession',
  'provenance', 'collection of', 'museum', 'exhibited', 'exhibition', 'catalogu', 'catalog ',
  'related image', 'reproduction', 'lettered', 'inscribed', 'signed', 'not held', 'wellcome',
  'copyright', 'courtesy', 'on loan', 'formerly in', 'best known for', 'his pupil', 'her pupil',
  'museo', 'collec', 'published', 'publication', 'reports of', 'figures', 'vol ', 'press,', 'unknown source', 'photographer',
].join('|'), 'i')

// Title words that say nothing about the object.
const STOP = new Set(['with', 'from', 'pair', 'part', 'that', 'this', 'their', 'them', 'into', 'over', 'under',
  'about', 'after', 'before', 'leaf', 'page', 'sheet', 'figure', 'photograph', 'photographs', 'image', 'print',
  'drawing', 'object', 'fragment', 'untitled', 'unknown', 'called', 'known', 'other'])

// "Court Ladies Making Dolls" -> ["court", "ladie", "makin", "dolls"] (first 5 letters, so "doll"/"dolls" match).
function titleStems(title) {
  return (title.toLowerCase().match(/[a-z]{4,}/g) || [])
    .filter((w) => !STOP.has(w))
    .map((w) => w.slice(0, 5))
}

function sentences(text) {
  return text.replace(/\s+/g, ' ').trim()
    .split(/(?<=[.!?])\s+(?=["“'(]?[A-Z])/)
    .map((s) => s.trim())
    .filter(Boolean)
}

// paragraphs: plain-text paragraphs (already without HTML).
// checkTitle: false for texts that are surely about the exhibit (e.g. the species' own article).
// Returns the excerpt (1-2 sentences, at most ~320 characters) or '' when nothing fits.
export function aboutText(title, paragraphs, { checkTitle = true } = {}) {
  const kept = sentences(paragraphs.join(' ')).filter((s) => s.length >= 25 && !OFF_TOPIC.test(s))
  let excerpt = ''
  for (const s of kept) {
    if (excerpt && (excerpt.length + s.length > 320)) break
    excerpt = excerpt ? `${excerpt} ${s}` : s
    if (excerpt.length >= 160) break
  }
  if (excerpt.length < 80 || excerpt.length > 420) return ''
  if (checkTitle) {
    const stems = titleStems(title)
    const low = excerpt.toLowerCase()
    if (stems.length === 0 || !stems.some((st) => low.includes(st))) return ''
  }
  return excerpt
}
