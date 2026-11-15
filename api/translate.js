// Vercel Function: translates exhibit descriptions from English to Lithuanian with
// Microsoft Azure Translator. It exists only to keep the Azure key secret: the browser calls
// /api/translate, and only this server code knows AZURE_TRANSLATOR_KEY (no VITE_ prefix, so
// Vite never puts it into the browser bundle).
//
// Request:  POST { texts: ["...", "..."] }      (English, plain text)
// Response: 200  { translations: ["...", "..."] } (Lithuanian, same order)
//
// Limits protect the free quota (F0: about 2 million characters a month): at most 20 texts and
// 6000 characters per request. Anyone who finds this address could still call it, so the
// limits keep each call small; the browser also caches results so it never asks twice.

const AZURE_URL = 'https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=en&to=lt&textType=plain'
const MAX_TEXTS = 20
const MAX_CHARS = 6000
const TIMEOUT_MS = 15000

function send(res, status, data) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

// Vercel gives a parsed req.body; the local dev server (vite.config.js) does the same.
// Read the raw stream only if neither did.
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') return JSON.parse(req.body)
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > MAX_CHARS * 4) throw new Error('too large')
  }
  return JSON.parse(raw || '{}')
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return send(res, 405, { error: 'Only POST is allowed.' })
  }

  // Other websites' pages may not use our quota: a browser always sends Origin with a POST from
  // a page, and it must be our own site. (A script outside a browser can fake this; the size
  // limits below still apply to it.)
  const origin = req.headers.origin
  if (origin) {
    let sameSite = false
    try { sameSite = new URL(origin).host === req.headers.host } catch { /* bad Origin */ }
    if (!sameSite) return send(res, 403, { error: 'Not allowed from this site.' })
  }

  const key = process.env.AZURE_TRANSLATOR_KEY
  const region = process.env.AZURE_TRANSLATOR_REGION
  if (!key) return send(res, 500, { error: 'Translator is not configured.' })

  let texts
  try {
    texts = (await readBody(req)).texts
  } catch {
    return send(res, 400, { error: 'Body must be JSON: { "texts": ["..."] }.' })
  }
  if (!Array.isArray(texts) || texts.length === 0 || texts.length > MAX_TEXTS
    || !texts.every((t) => typeof t === 'string')) {
    return send(res, 400, { error: `"texts" must be 1-${MAX_TEXTS} strings.` })
  }
  const chars = texts.reduce((n, t) => n + t.length, 0)
  if (chars > MAX_CHARS) return send(res, 413, { error: `At most ${MAX_CHARS} characters per request.` })

  const headers = { 'Content-Type': 'application/json', 'Ocp-Apim-Subscription-Key': key }
  // "global" resources don't need the region header; regional ones (e.g. swedencentral) do.
  if (region && region.toLowerCase() !== 'global') headers['Ocp-Apim-Subscription-Region'] = region

  try {
    const azure = await fetch(AZURE_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(texts.map((Text) => ({ Text }))),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!azure.ok) {
      // Log Azure's status for us, but never send its details (or the key) to the browser.
      console.error('Azure Translator error', azure.status)
      const status = azure.status === 429 ? 429 : 502
      return send(res, status, { error: status === 429 ? 'Translation limit reached.' : 'Translator failed.' })
    }
    const data = await azure.json()
    const translations = data.map((d) => d?.translations?.[0]?.text ?? '')
    return send(res, 200, { translations })
  } catch (err) {
    console.error('Azure Translator request failed', err.name)
    return send(res, 504, { error: 'Translator did not answer in time.' })
  }
}
