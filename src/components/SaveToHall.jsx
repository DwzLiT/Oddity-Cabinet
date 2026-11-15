import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../lib/auth.jsx'
import { findSimilar, similarCards, similarText } from '../lib/similar.js'

// "Išsaugoti į salę": copies a snapshot of the exhibit into museum_items.
// The snapshot matters: the Zapier webhook only receives this one row, so it must carry
// the title, picture, source, license and author by itself.
// similar_items: 5 similar exhibits from the same museum, found at save time (see lib/similar.js).
// What the browser does NOT send: user_id (database default = the signed-in user),
// user_email and similar_html (database triggers always set them). RLS also checks that the hall is yours.
export default function SaveToHall({ item, searchHint = '' }) {
  const { user } = useAuth()
  const [halls, setHalls] = useState([])
  const [savedIn, setSavedIn] = useState([]) // hall ids that already hold this exhibit
  const [status, setStatus] = useState('loading') // loading | error | ready
  const [hallId, setHallId] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null) // { kind: 'ok' | 'error', text }

  const load = useCallback(async () => {
    setStatus('loading')
    const [hallsRes, itemsRes] = await Promise.all([
      supabase.from('collections').select('id, name').order('created_at', { ascending: false }),
      supabase.from('museum_items').select('collection_id')
        .eq('source', item.source).eq('external_id', item.external_id),
    ])
    if (hallsRes.error || itemsRes.error) return setStatus('error')
    const used = itemsRes.data.map((r) => r.collection_id)
    setHalls(hallsRes.data)
    setSavedIn(used)
    // Suggest the first hall that doesn't have this exhibit yet.
    setHallId((hallsRes.data.find((h) => !used.includes(h.id)) || hallsRes.data[0])?.id || '')
    setStatus('ready')
  }, [item.source, item.external_id])

  useEffect(() => {
    if (!user) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [user, load])

  if (!user) {
    return (
      <div className="save-box">
        <p className="save-title">Patiko eksponatas?</p>
        <p className="save-hint"><Link to="/prisijungti">Prisijunkite</Link>, kad galėtumėte jį išsaugoti savo muziejaus salėje.</p>
      </div>
    )
  }

  async function save(e) {
    e.preventDefault()
    setSaving('similar')
    setMessage(null)
    // Suggestions for the email; if the museum is slow or fails, we save without them.
    const similarList = await findSimilar(item, { hint: searchHint })
    setSaving('saving')
    const { error } = await supabase.from('museum_items').insert({
      collection_id: hallId,
      type: item.type || 'oddity',
      source: item.source,
      external_id: String(item.external_id),
      title: String(item.title || 'Be pavadinimo').slice(0, 300),
      image_url: item.image_url || item.pictures?.[0]?.small || null,
      source_url: item.source_url || null,
      license: item.license || null,
      creator: item.creator || null,
      note: note.trim().slice(0, 500) || null,
      similar_items: similarText(similarList, item.source),
      // With pictures; the database builds the email HTML (similar_html) from these itself.
      similar_cards: similarCards(similarList),
    })
    setSaving(false)
    const hall = halls.find((h) => h.id === hallId)
    if (error) {
      // 23505 = unique (collection_id, source, external_id): it's already in that hall.
      const text = error.code === '23505'
        ? `Šis eksponatas jau yra salėje „${hall?.name}“.`
        : 'Nepavyko išsaugoti. ' + error.message
      return setMessage({ kind: 'error', text })
    }
    setSavedIn((list) => [...list, hallId])
    setNote('')
    setMessage({ kind: 'ok', text: `Išsaugota salėje „${hall?.name}“.` })
  }

  const savedNames = halls.filter((h) => savedIn.includes(h.id)).map((h) => `„${h.name}“`)

  return (
    <form className="save-box form" onSubmit={save}>
      <p className="save-title">Išsaugoti į salę</p>

      {status === 'loading' && <p className="save-hint">Ieškoma jūsų salių…</p>}
      {status === 'error' && (
        <p className="msg msg-error" role="alert">
          Nepavyko įkelti jūsų salių. <button type="button" className="link-btn" onClick={load}>Bandyti dar kartą</button>
        </p>
      )}
      {status === 'ready' && halls.length === 0 && (
        <p className="save-hint">
          Dar neturite salių. <Link to="/mano-muziejus">Sukurkite salę „Mano muziejuje“</Link> ir grįžkite.
        </p>
      )}

      {status === 'ready' && halls.length > 0 && (
        <>
          {savedNames.length > 0 && <p className="save-hint">Jau yra: {savedNames.join(', ')}.</p>}
          <label>
            Salė
            <select value={hallId} onChange={(e) => { setHallId(e.target.value); setMessage(null) }}>
              {halls.map((h) => (
                <option key={h.id} value={h.id}>{h.name}{savedIn.includes(h.id) ? ' (jau yra)' : ''}</option>
              ))}
            </select>
          </label>
          <label>
            Pastaba (nebūtina)
            <input maxLength={500} placeholder="Kuo šis eksponatas jums įdomus?" value={note}
              onChange={(e) => setNote(e.target.value)} />
          </label>
          {message && (
            <p className={`msg ${message.kind === 'ok' ? 'msg-ok' : 'msg-error'}`} role={message.kind === 'ok' ? 'status' : 'alert'}>
              {message.text}
            </p>
          )}
          <button className="btn" type="submit" disabled={saving || !hallId || savedIn.includes(hallId)}>
            {saving === 'similar' ? 'Ieškoma panašių eksponatų…' : saving ? 'Saugoma…' : savedIn.includes(hallId) ? 'Jau išsaugota' : 'Išsaugoti'}
          </button>
        </>
      )}
    </form>
  )
}
