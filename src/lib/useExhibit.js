import { useCallback, useEffect, useState } from 'react'
import { getMetObject, metErrorText } from '../sources/met.js'
import { cmaErrorText, getCmaObject } from '../sources/cma.js'
import { getWellcomeObject, wellcomeErrorText } from '../sources/wellcome.js'
import { getInatObject, inatErrorText } from '../sources/inaturalist.js'
import { findDescriptions } from '../sources/wikipedia.js'
import { useMetRetry } from './useMetRetry.js'

// Which sources can show a full exhibit.
const LOADERS = { met: getMetObject, cma: getCmaObject, wellcome: getWellcomeObject, inat: getInatObject }
const ERROR_TEXT = { met: metErrorText, cma: cmaErrorText, wellcome: wellcomeErrorText, inat: inatErrorText }
export const exhibitErrorText = (source, kind, seconds) => (ERROR_TEXT[source] || metErrorText)(kind, seconds)

// Loads one exhibit with everything the exhibit page and the catalog viewer show:
//   status: loading | error | missing | ready
//   description: { status: loading | ready | none | curator, data } (Wikipedia, if no curator text)
//   canShow: the exhibit has a picture with an allowed license (our content rule)
// Used by the exhibit page and by the catalog's photo viewer.
export function useExhibit(source, id) {
  const load = LOADERS[source]
  const [item, setItem] = useState(null)
  const [loadStatus, setStatus] = useState('loading')
  // An unknown source is always "missing", even if a previous exhibit is still in state.
  const status = load ? loadStatus : 'missing'
  const [errorKind, setErrorKind] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const retry = useCallback(() => setReloadKey((k) => k + 1), [])
  const { retryIn, retryNow } = useMetRetry(status === 'error', errorKind, retry)

  useEffect(() => {
    if (!load) return
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus('loading')
    load(id, { signal: controller.signal })
      .then((data) => {
        setItem(data)
        setStatus(data ? 'ready' : 'missing')
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        console.error(err)
        setErrorKind(err.kind || 'server')
        setStatus('error')
      })
    return () => controller.abort()
  }, [load, id, reloadKey])

  // The shown item must be the one asked for (not the previous one while the next is loading).
  const current = status === 'ready' && item && item.source === source && item.external_id === String(id) ? item : null
  const shownStatus = status === 'ready' && !current ? 'loading' : status

  // A real curator text from the museum (CMA, Wellcome) is the best description; then we don't ask Wikipedia.
  const hasCurator = current?.curatorText?.length > 0

  // Description from Wikipedia, loaded after the exhibit. It's optional: if Wikipedia is slow
  // or has nothing, the page simply shows no description block.
  const [desc, setDesc] = useState({ for: '', status: 'idle', data: null }) // idle | loading | ready | none
  const descKey = current ? `${current.source}:${current.external_id}` : ''
  useEffect(() => {
    if (!current || hasCurator) return
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDesc({ for: descKey, status: 'loading', data: null })
    findDescriptions(current, { signal: controller.signal })
      .then((data) => setDesc({ for: descKey, status: data.length ? 'ready' : 'none', data }))
      .catch((err) => {
        if (controller.signal.aborted) return
        console.warn('Wikipedia description skipped:', err)
        setDesc({ for: descKey, status: 'none', data: null })
      })
    return () => controller.abort()
  }, [current, descKey, hasCurator])
  const description = hasCurator ? { status: 'curator', data: null }
    : desc.for === descKey ? desc : { status: 'loading', data: null }

  const canShow = Boolean(current && current.isPublicDomain && current.hasImage)
  return { item: current, status: shownStatus, errorKind, retryIn, retryNow, description, canShow }
}
