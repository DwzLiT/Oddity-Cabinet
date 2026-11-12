import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../lib/auth.jsx'
import { Empty, ErrorState, Loading } from '../components/Status.jsx'

const TYPE_LABEL = { illusion: 'Iliuzija', oddity: 'Keistenybė' }
// Sources that have their own exhibit page (/eksponatas/:source/:id).
const EXHIBIT_SOURCES = new Set(['met', 'cma', 'wellcome', 'inat'])
const SOURCE_NAME = {
  met: 'The Met', cma: 'Cleveland Museum of Art', wellcome: 'Wellcome Collection', inat: 'iNaturalist',
  local: 'Oddity Cabinet',
}

// Filter by type (the museum_items.type column) and search, both kept in the address
// (?tipas=illusion&q=kauke), so a reload or a shared link keeps them.
const TYPE_FILTERS = [
  { id: '', label: 'Visi' },
  { id: 'illusion', label: 'Iliuzijos' },
  { id: 'oddity', label: 'Keistenybės' },
]
// Lowercase without accents: "kaukė" finds "Kaukė" and "kauke".
const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export default function MyMuseum() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const typeFilter = TYPE_FILTERS.some((f) => f.id === params.get('tipas')) ? params.get('tipas') || '' : ''
  const query = params.get('q') || ''
  const filtering = Boolean(typeFilter || query.trim())
  function updateFilter(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  // An exhibit matches if its type fits and the search words are in its title, note or author.
  const matches = (item) => (!typeFilter || item.type === typeFilter)
    && norm([item.title, item.note, item.creator].join(' ')).includes(norm(query.trim()))
  const [halls, setHalls] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | ready
  const [errorText, setErrorText] = useState('')

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')

  // RLS returns only this user's halls and exhibits, so no user filter is needed here.
  const load = useCallback(async () => {
    setStatus('loading')
    const { data, error } = await supabase
      .from('collections')
      .select('id, name, description, created_at, museum_items (id, type, source, external_id, title, image_url, source_url, license, creator, note, created_at)')
      .order('created_at', { ascending: false })
      .order('created_at', { referencedTable: 'museum_items', ascending: false })

    if (error) {
      setErrorText('Nepavyko įkelti jūsų muziejaus. ' + error.message)
      setStatus('error')
      return
    }
    setHalls(data)
    setStatus('ready')
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  async function createHall(e) {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    setSuccess('')

    const { data, error } = await supabase
      .from('collections')
      .insert({ name: name.trim(), description: description.trim() || null })
      .select('id, name, description, created_at')
      .single()

    setSaving(false)
    if (error) return setFormError('Nepavyko sukurti salės. ' + error.message)

    setHalls((list) => [{ ...data, museum_items: [] }, ...list])
    setName('')
    setDescription('')
    setSuccess(`Salė „${data.name}“ sukurta.`)
  }

  async function deleteHall(hall) {
    const count = hall.museum_items.length
    const question = count
      ? `Ištrinti salę „${hall.name}“ ir ${count} joje esančius eksponatus?`
      : `Ištrinti salę „${hall.name}“?`
    if (!window.confirm(question)) return

    const { error } = await supabase.from('collections').delete().eq('id', hall.id)
    if (error) return setFormError('Nepavyko ištrinti salės. ' + error.message)
    setHalls((list) => list.filter((h) => h.id !== hall.id))
    setSuccess(`Salė „${hall.name}“ ištrinta.`)
  }

  async function removeItem(hall, item) {
    if (!window.confirm(`Pašalinti „${item.title}“ iš salės „${hall.name}“?`)) return
    const { error } = await supabase.from('museum_items').delete().eq('id', item.id)
    if (error) return setFormError('Nepavyko pašalinti eksponato. ' + error.message)
    setHalls((list) => list.map((h) => (h.id === hall.id
      ? { ...h, museum_items: h.museum_items.filter((i) => i.id !== item.id) }
      : h)))
    setSuccess(`„${item.title}“ pašalintas iš salės „${hall.name}“.`)
  }

  const allItems = halls.flatMap((h) => h.museum_items)
  const shownCount = allItems.filter(matches).length

  return (
    <section>
      <p className="eyebrow">Tavo kabinetas</p>
      <h1>Mano muziejus</h1>
      <p className="lead">Kurk sales ir pildyk jas eksponatais, kuriuos atrandi kabinete. Prisijungta kaip {user.email}.</p>

      <form className="form hall-form" onSubmit={createHall}>
        <p className="form-title">Nauja salė</p>
        <label>
          Pavadinimas
          <input required maxLength={80} placeholder="pvz. Keista gamta" value={name}
            onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Aprašymas (nebūtina)
          <input maxLength={500} placeholder="Kas bus šioje salėje?" value={description}
            onChange={(e) => setDescription(e.target.value)} />
        </label>
        {formError && <p className="msg msg-error" role="alert">{formError}</p>}
        {success && <p className="msg msg-ok" role="status">{success}</p>}
        <button className="btn" type="submit" disabled={saving || !name.trim()}>
          {saving ? 'Kuriama…' : 'Sukurti salę'}
        </button>
      </form>

      <h2 className="section-title">Mano salės</h2>

      {status === 'loading' && <Loading text="Atrakinamas jūsų kabinetas…" />}
      {status === 'error' && <ErrorState text={errorText} onRetry={load} />}
      {status === 'ready' && halls.length === 0 && (
        <Empty title="Jūsų muziejus dar tuščias">
          <p>Sukurkite pirmą salę aukščiau, tada <Link to="/keistenybes">atraskite keistenybių</Link> arba <Link to="/iliuzijos">iliuzijų</Link> ir išsaugokite jas čia.</p>
        </Empty>
      )}

      {status === 'ready' && halls.length > 0 && (
        <div className="catalog-controls">
          <div className="chips" role="group" aria-label="Eksponato tipas">
            {TYPE_FILTERS.map((f) => {
              const count = allItems.filter((i) => !f.id || i.type === f.id).length
              return (
                <button key={f.id || 'all'} type="button" className={`chip${typeFilter === f.id ? ' active' : ''}`}
                  aria-pressed={typeFilter === f.id} onClick={() => updateFilter('tipas', f.id)}>
                  {f.label} ({count})
                </button>
              )
            })}
          </div>
          <div className="search">
            <input type="search" maxLength={60} placeholder="Ieškoti pagal pavadinimą, pastabą ar autorių"
              aria-label="Ieškoti mano eksponatų" value={query} onChange={(e) => updateFilter('q', e.target.value)} />
          </div>
          {filtering && (
            <p className="search-note" role="status">
              Rasta <strong>{shownCount}</strong> iš {allItems.length}.{' '}
              <button type="button" className="link-btn" onClick={() => setParams({}, { replace: true })}>Rodyti viską</button>
            </p>
          )}
        </div>
      )}

      {status === 'ready' && halls.length > 0 && filtering && shownCount === 0 && (
        <Empty title="Nieko nerasta">
          <p>Jūsų salėse nėra eksponatų, atitinkančių filtrą.</p>
          <button type="button" className="btn btn-ghost" onClick={() => setParams({}, { replace: true })}>Rodyti viską</button>
        </Empty>
      )}

      {status === 'ready' && halls.length > 0 && (
        <div className="halls">
          {/* While filtering, halls without matching exhibits are hidden. */}
          {halls.filter((hall) => !filtering || hall.museum_items.some(matches)).map((hall) => {
            const shown = hall.museum_items.filter(matches)
            return (
            <article key={hall.id} className="hall">
              <header className="hall-head">
                <div>
                  <h3>{hall.name}</h3>
                  {hall.description && <p className="hall-desc">{hall.description}</p>}
                </div>
                <span className="hall-count">
                  {filtering ? `${shown.length} iš ${hall.museum_items.length}` : hall.museum_items.length} eksp.
                </span>
              </header>

              {hall.museum_items.length === 0 ? (
                <p className="hall-empty">Salė tuščia. Atidarykite eksponatą <Link to="/keistenybes">kataloge</Link> ir spauskite „Išsaugoti“.</p>
              ) : (
                <ul className="exhibits">
                  {shown.map((item) => (
                    <li key={item.id} className="exhibit">
                      {item.image_url
                        ? <img src={item.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" />
                        : <div className="exhibit-noimg" aria-hidden="true">?</div>}
                      <div>
                        <span className={`tag tag-${item.type}`}>{TYPE_LABEL[item.type]}</span>
                        <p className="exhibit-title">
                          {item.source === 'local'
                            ? <Link to={`/iliuzijos/${encodeURIComponent(item.external_id)}`}>{item.title}</Link>
                            : EXHIBIT_SOURCES.has(item.source)
                            ? <Link to={`/eksponatas/${item.source}/${encodeURIComponent(item.external_id)}`}>{item.title}</Link>
                            : item.title}
                        </p>
                        {item.note && <p className="exhibit-note">„{item.note}“</p>}
                        <p className="exhibit-credit">
                          {[SOURCE_NAME[item.source] || item.source, item.creator, item.license].filter(Boolean).join(' · ')}
                        </p>
                        <button className="link-danger" onClick={() => removeItem(hall, item)}>Pašalinti</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <button className="link-danger" onClick={() => deleteHall(hall)}>Ištrinti salę</button>
            </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
