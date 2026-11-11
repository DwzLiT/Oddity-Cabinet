// Shared JSON fetcher for keyless public APIs (Wellcome, iNaturalist).
// - caches answers in memory and in sessionStorage (public data only);
// - gives up after a timeout and stops at once when the page cancels the request;
// - sends no Referer, so the API doesn't learn which of our pages the visitor is on;
// - turns failures into a SourceError with a `kind` the pages understand.
import { createSessionCache } from './sessionCache.js'

export class SourceError extends Error {
  constructor(kind, message, status) {
    super(message)
    this.kind = kind // 'blocked' | 'offline' | 'server' | 'missing'
    this.status = status
  }
}

function classify(name, err) {
  if (err instanceof SourceError) return err
  if (err.status === 404 || err.status === 410) return new SourceError('missing', `${name} ${err.status}`, err.status)
  if (err.status === 403 || err.status === 429) return new SourceError('blocked', `${name} ${err.status}`, err.status)
  if (err.status) return new SourceError('server', `${name} ${err.status}`, err.status)
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return new SourceError('offline', 'Offline')
  return new SourceError('server', err.message || `${name} unreachable`)
}

// headers: extra request headers (Wikimedia asks apps to name themselves in Api-User-Agent).
export function createApiClient(name, { cachePrefix, timeoutMs = 15000, headers }) {
  const store = createSessionCache(cachePrefix)
  const memory = new Map()

  // persist: false = keep the answer in memory only (for big raw answers we shrink and cache ourselves).
  return async function getJson(url, signal, { persist = true } = {}) {
    if (memory.has(url)) return memory.get(url)
    const cached = persist ? store.read(url) : undefined
    if (cached !== undefined) {
      memory.set(url, cached)
      return cached
    }
    const timeout = AbortSignal.timeout(timeoutMs)
    let res
    try {
      res = await fetch(url, {
        referrerPolicy: 'no-referrer',
        headers,
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      })
    } catch (err) {
      if (signal?.aborted) throw err
      throw classify(name, err)
    }
    if (!res.ok) throw classify(name, { status: res.status })
    const data = await res.json()
    if (persist) {
      memory.set(url, data)
      store.write(url, data)
    }
    return data
  }
}
