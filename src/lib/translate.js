import { useState } from 'react'
import { createSessionCache } from './sessionCache.js'
import { findLithuanianArticle } from '../sources/wikipedia.js'

// "Versti į lietuvių": English descriptions -> Lithuanian.
// - Wikipedia texts: first the Lithuanian Wikipedia article on the same topic (a real text,
//   no translation needed); only if there is none, a machine translation.
// - Museum curator texts: machine translation.
// Machine translation goes through our own /api/translate (api/translate.js), which keeps the
// Azure key secret. Results are cached in this tab (sessionStorage), so the same text is never
// sent twice: this saves the free monthly quota.

const store = createSessionCache('tr:v1:')
// Same limits as api/translate.js (a bit lower, to be safe).
const MAX_TEXTS = 20
const MAX_CHARS = 5500

// Short cache key for a long text (not secret, just to keep sessionStorage keys small).
function textKey(text) {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0
  return `${text.length}:${h.toString(36)}`
}

async function callApi(texts, signal) {
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texts }),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
  })
  if (!res.ok) {
    const err = new Error(`Translate ${res.status}`)
    err.kind = res.status === 429 ? 'limit' : 'server'
    throw err
  }
  const { translations } = await res.json()
  if (!Array.isArray(translations) || translations.length !== texts.length) throw new Error('Bad answer')
  return translations
}

// Translates English plain texts; returns Lithuanian texts in the same order.
export async function translateToLt(texts, { signal } = {}) {
  const clean = texts.map((t) => String(t || '').slice(0, MAX_CHARS))
  const out = clean.map((t) => (t.trim() ? store.read(textKey(t)) : t))
  const todo = out.map((v, i) => (v === undefined ? i : -1)).filter((i) => i >= 0)

  // Send in batches the API accepts.
  let batch = []
  let chars = 0
  const flush = async () => {
    if (!batch.length) return
    const result = await callApi(batch.map((i) => clean[i]), signal)
    batch.forEach((i, n) => {
      out[i] = result[n]
      store.write(textKey(clean[i]), result[n])
    })
    batch = []
    chars = 0
  }
  for (const i of todo) {
    if (batch.length >= MAX_TEXTS || chars + clean[i].length > MAX_CHARS) await flush()
    batch.push(i)
    chars += clean[i].length
  }
  await flush()
  return out
}

// What the exhibit's description looks like in Lithuanian:
//   curator: { title, paragraphs, funFact }               (machine translated)
//   wiki:    [{ ...block, text, lt: { title, url } | null, machine }]
async function translateDescription(item, description, signal) {
  if (description.status === 'curator') {
    const parts = [item.curatorTitle || '', ...item.curatorText, item.funFact || '']
    const lt = await translateToLt(parts, { signal })
    return { curator: { title: lt[0], paragraphs: lt.slice(1, -1), funFact: lt.at(-1) } }
  }
  const wiki = []
  for (const block of description.data || []) {
    // A missing Lithuanian article (or Wikipedia being slow) just means: machine translation.
    const ltArticle = await findLithuanianArticle(block.title, { signal }).catch(() => null)
    if (ltArticle) {
      wiki.push({ ...block, text: ltArticle.text, lt: { title: ltArticle.title, url: ltArticle.url }, machine: false })
    } else {
      const [text] = await translateToLt([block.text], { signal })
      wiki.push({ ...block, text, lt: null, machine: true })
    }
  }
  return { wiki }
}

// State for one exhibit: { status: off | loading | on | error, data, errorKind }.
// A new exhibit (other key) starts in the original language again.
export function useDescriptionTranslation(item, description) {
  const key = item ? `${item.source}:${item.external_id}` : ''
  const [state, setState] = useState({ for: '', status: 'off', data: null, errorKind: '' })
  const current = state.for === key ? state : { status: 'off', data: null, errorKind: '' }

  async function translate() {
    setState({ for: key, status: 'loading', data: null, errorKind: '' })
    try {
      const data = await translateDescription(item, description)
      setState((s) => (s.for === key ? { for: key, status: 'on', data, errorKind: '' } : s))
    } catch (err) {
      console.warn('Translation failed:', err)
      setState((s) => (s.for === key ? { for: key, status: 'error', data: null, errorKind: err.kind || 'server' } : s))
    }
  }
  const showOriginal = () => setState({ for: key, status: 'off', data: null, errorKind: '' })

  const canTranslate = description.status === 'curator' || (description.status === 'ready' && description.data?.length > 0)
  return { ...current, canTranslate, translate, showOriginal }
}
