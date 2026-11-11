import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../lib/auth.jsx'
import { Empty, ErrorState, Loading } from '../components/Status.jsx'

const TYPE_LABEL = { illusion: 'Iliuzija', oddity: 'Keistenybė' }

export default function MyMuseum() {
  const { user } = useAuth()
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
      .select('id, name, description, created_at, museum_items (id, type, title, image_url, source_url, note, created_at)')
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
        <div className="halls">
          {halls.map((hall) => (
            <article key={hall.id} className="hall">
              <header className="hall-head">
                <div>
                  <h3>{hall.name}</h3>
                  {hall.description && <p className="hall-desc">{hall.description}</p>}
                </div>
                <span className="hall-count">{hall.museum_items.length} eksp.</span>
              </header>

              {hall.museum_items.length === 0 ? (
                <p className="hall-empty">Salė tuščia. Eksponatus galėsite išsaugoti iš katalogo.</p>
              ) : (
                <ul className="exhibits">
                  {hall.museum_items.map((item) => (
                    <li key={item.id} className="exhibit">
                      {item.image_url
                        ? <img src={item.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" />
                        : <div className="exhibit-noimg" aria-hidden="true">?</div>}
                      <div>
                        <span className={`tag tag-${item.type}`}>{TYPE_LABEL[item.type]}</span>
                        <p className="exhibit-title">{item.title}</p>
                        {item.note && <p className="exhibit-note">„{item.note}“</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <button className="link-danger" onClick={() => deleteHall(hall)}>Ištrinti salę</button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
