// Small cache in sessionStorage: lives in this browser tab only and is cleared when the tab closes.
// We store only public API data (museum objects, Wikipedia summaries), never personal data.
// sessionStorage can be full, disabled or throw in private mode: then we simply skip it.

export function createSessionCache(prefix) {
  // Remove entries of older versions of this cache (e.g. "met:v1:" when the prefix is "met:v3:").
  const family = prefix.split(':')[0] + ':'
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(family) && !k.startsWith(prefix))
      .forEach((k) => sessionStorage.removeItem(k))
  } catch { /* storage unavailable: nothing to clean */ }

  return {
    read(key) {
      try {
        const raw = sessionStorage.getItem(prefix + key)
        return raw ? JSON.parse(raw) : undefined
      } catch {
        return undefined
      }
    },
    write(key, data) {
      try {
        sessionStorage.setItem(prefix + key, JSON.stringify(data))
      } catch {
        // Probably full: drop this cache's own entries (not other data) and try once more.
        try {
          Object.keys(sessionStorage).filter((k) => k.startsWith(prefix)).forEach((k) => sessionStorage.removeItem(k))
          sessionStorage.setItem(prefix + key, JSON.stringify(data))
        } catch { /* give up quietly; the memory cache still works */ }
      }
    },
  }
}
