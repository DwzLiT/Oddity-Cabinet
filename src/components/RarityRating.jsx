import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../lib/auth.jsx'

const LABELS = ['', 'Įprasta', 'Šiek tiek keista', 'Keista', 'Labai keista', 'Neregėta keistenybė']

// One key per exhibit across the whole site, e.g. "cma:94979" or "local:cafe-wall".
function ratingKey(item) {
  return `${item.source}:${item.external_id}`.slice(0, 200)
}

// "Retumo įvertinimas" (Rarity Rating 1-5).
// Everyone sees the average from the rating_stats view (it shows only item_key, average
// and vote count, never who voted). Signed-in visitors can give, change or remove their
// own score; RLS lets each user touch only their own row in ratings, and the database
// fills user_id itself, so the browser cannot vote in someone else's name.
export default function RarityRating({ item }) {
  const { user } = useAuth()
  const key = ratingKey(item)
  const [status, setStatus] = useState('loading') // loading | error | ready
  const [stats, setStats] = useState(null) // { avg_score, votes } or null = nobody voted yet
  const [mine, setMine] = useState(null) // my score 1-5 or null
  const [hover, setHover] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadStats = useCallback(async () => {
    const { data, error: err } = await supabase.from('rating_stats')
      .select('avg_score, votes').eq('item_key', key).maybeSingle()
    if (err) throw err
    setStats(data)
  }, [key])

  const load = useCallback(async () => {
    if (!supabase) return setStatus('error')
    setStatus('loading')
    try {
      await loadStats()
      if (user) {
        const { data, error: err } = await supabase.from('ratings')
          .select('score').eq('item_key', key).maybeSingle()
        if (err) throw err
        setMine(data?.score ?? null)
      } else {
        setMine(null)
      }
      setStatus('ready')
    } catch (err) {
      console.warn('Rating load failed:', err)
      setStatus('error')
    }
  }, [key, user, loadStats])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  async function rate(score) {
    setSaving(true)
    setError('')
    // A click on your current score takes the vote back.
    const { error: err } = score === mine
      ? await supabase.from('ratings').delete().eq('item_key', key)
      : await supabase.from('ratings').upsert({ item_key: key, score }, { onConflict: 'user_id,item_key' })
    if (err) {
      setSaving(false)
      console.warn('Rating save failed:', err)
      return setError('Nepavyko išsaugoti įvertinimo. Bandykite dar kartą.')
    }
    setMine(score === mine ? null : score)
    // The average line can appear and push the stars down under the mouse: show the saved score.
    setHover(0)
    try { await loadStats() } catch { /* the old average stays; the vote itself is saved */ }
    setSaving(false)
  }

  const shown = hover || mine || 0

  return (
    <div className="save-box rating-box">
      <p className="save-title">Retumo įvertinimas</p>

      {status === 'loading' && <p className="save-hint">Kraunamas įvertinimas…</p>}
      {status === 'error' && (
        <p className="msg msg-error" role="alert">
          Nepavyko įkelti įvertinimo. <button type="button" className="link-btn" onClick={load}>Bandyti dar kartą</button>
        </p>
      )}

      {status === 'ready' && (
        <>
          {stats
            ? (
              <p className="rating-avg">
                <span className="rating-avg-num">{Number(stats.avg_score).toFixed(1)}</span> / 5
                <span className="save-hint"> · {stats.votes} {votesWord(stats.votes)}</span>
              </p>
            )
            : <p className="save-hint">Dar niekas neįvertino. Būkite pirmas!</p>}

          {user ? (
            <>
              <div className="rating-stars" role="group" aria-label="Jūsų įvertinimas: kiek keistas šis eksponatas?"
                onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className={`star${n <= shown ? ' on' : ''}`}
                    aria-label={`${n} iš 5: ${LABELS[n]}`} aria-pressed={mine === n} disabled={saving}
                    onMouseEnter={() => setHover(n)} onFocus={() => setHover(n)} onBlur={() => setHover(0)}
                    onClick={() => rate(n)}>
                    ★
                  </button>
                ))}
                <span className="rating-label" aria-live="polite">
                  {saving ? 'Saugoma…' : shown ? LABELS[shown] : 'Įvertinkite'}
                </span>
              </div>
              {mine && !saving && (
                <p className="save-hint">Jūsų balas: {mine}. Paspaudę tą pačią žvaigždutę, įvertinimą atšauksite.</p>
              )}
              {error && <p className="msg msg-error" role="alert">{error}</p>}
            </>
          ) : (
            <p className="save-hint"><Link to="/prisijungti">Prisijunkite</Link>, kad galėtumėte įvertinti.</p>
          )}
        </>
      )}
    </div>
  )
}

// Lithuanian plural: 1 balsas, 2-9 balsai, 10-20 balsų, 21 balsas...
function votesWord(n) {
  const last = n % 10
  const lastTwo = n % 100
  if (last === 1 && lastTwo !== 11) return 'balsas'
  if (last >= 2 && (lastTwo < 10 || lastTwo > 20)) return 'balsai'
  return 'balsų'
}
