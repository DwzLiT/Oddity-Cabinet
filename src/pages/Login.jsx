import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { authErrorText, useAuth } from '../lib/auth.jsx'

export default function Login() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const goTo = location.state?.from ?? '/mano-muziejus'

  const [mode, setMode] = useState('login') // 'login' | 'signup'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  // Fields the person typed into themselves (as opposed to browser autofill).
  const [typed, setTyped] = useState({ email: false, password: false })

  if (user) {
    return (
      <section className="auth">
        <p className="eyebrow">Įėjimas</p>
        <h1>Jūs jau viduje</h1>
        <p className="lead">Prisijungta kaip <strong>{user.email}</strong>.</p>
        <div className="row">
          <Link className="btn" to="/mano-muziejus">Į mano muziejų</Link>
          <button className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>Atsijungti</button>
        </div>
      </section>
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    setInfo('')

    const credentials = { email: email.trim(), password }
    const { data, error } = mode === 'login'
      ? await supabase.auth.signInWithPassword(credentials)
      : await supabase.auth.signUp(credentials)

    setBusy(false)
    if (error) return setError(authErrorText(error))

    if (data.session) {
      navigate(goTo, { replace: true })
    } else {
      // Only happens if "Confirm email" is turned on in Supabase.
      setInfo('Registracija pavyko. Patvirtinkite el. paštą ir prisijunkite.')
      setMode('login')
    }
  }

  const isLogin = mode === 'login'
  const setters = { email: setEmail, password: setPassword }

  function switchMode(next) {
    setMode(next)
    setError('')
    setInfo('')
    setEmail('')
    setPassword('')
    setTyped({ email: false, password: false })
  }

  // Typing and deleting have an inputType; browser autofill has none or "insertReplacementText".
  function handleChange(field, e) {
    const kind = e.nativeEvent?.inputType
    if (kind && kind !== 'insertReplacementText') setTyped((t) => ({ ...t, [field]: true }))
    setters[field](e.target.value)
  }

  // On the sign-up tab, clear a field the browser filled in by itself as soon as it is clicked.
  function handleFocus(field, e) {
    if (!isLogin && !typed[field] && e.target.value) setters[field]('')
  }

  return (
    <section className="auth">
      <p className="eyebrow">Įėjimas</p>
      <h1>{isLogin ? 'Prisijungti' : 'Registruotis'}</h1>
      <p className="lead">
        {isLogin
          ? 'Prisijunkite, kad galėtumėte kurti savo sales ir išsaugoti eksponatus.'
          : 'Susikurkite paskyrą ir pradėkite savo keistenybių kabinetą.'}
      </p>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={isLogin} className={isLogin ? 'tab active' : 'tab'}
          onClick={() => switchMode('login')}>Prisijungti</button>
        <button role="tab" aria-selected={!isLogin} className={!isLogin ? 'tab active' : 'tab'}
          onClick={() => switchMode('signup')}>Registruotis</button>
      </div>

      {/* key: rebuild the inputs when switching tabs so autofilled values don't carry over */}
      <form key={mode} className="form" onSubmit={handleSubmit} autoComplete={isLogin ? 'on' : 'off'}>
        <label>
          El. paštas
          <input type="email" name={isLogin ? 'email' : 'new-email'} required
            autoComplete={isLogin ? 'email' : 'off'} placeholder="vardas@pastas.lt" value={email}
            onChange={(e) => handleChange('email', e)} onFocus={(e) => handleFocus('email', e)} />
        </label>
        <label>
          Slaptažodis
          <input type="password" name={isLogin ? 'password' : 'new-password'} required minLength={6}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            placeholder={isLogin ? 'Jūsų slaptažodis' : 'Bent 6 simboliai'} value={password}
            onChange={(e) => handleChange('password', e)} onFocus={(e) => handleFocus('password', e)} />
        </label>

        {error && <p className="msg msg-error" role="alert">{error}</p>}
        {info && <p className="msg msg-ok" role="status">{info}</p>}

        <button className="btn" type="submit" disabled={busy || !supabase}>
          {busy ? 'Palaukite…' : isLogin ? 'Prisijungti' : 'Sukurti paskyrą'}
        </button>
      </form>
    </section>
  )
}
