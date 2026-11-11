import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase.js'

const AuthContext = createContext({ user: null, loading: true })

// Keeps the signed-in user available to the whole app and in sync with Supabase.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(supabase))

  useEffect(() => {
    if (!supabase) return

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setLoading(false)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return <AuthContext.Provider value={{ user, loading }}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}

// Supabase returns English error messages; show the common ones in Lithuanian.
// eslint-disable-next-line react-refresh/only-export-components
export function authErrorText(error) {
  const msg = error?.message ?? ''
  if (/invalid login credentials/i.test(msg)) return 'Neteisingas el. paštas arba slaptažodis.'
  if (/already registered|already exists/i.test(msg)) return 'Toks vartotojas jau yra. Prisijunkite.'
  if (/password should be at least/i.test(msg)) return 'Slaptažodis per trumpas: reikia bent 6 simbolių.'
  if (/unable to validate email|invalid email|email address .* is invalid/i.test(msg)) return 'Neteisingas el. pašto adresas.'
  if (/rate limit|too many/i.test(msg)) return 'Per daug bandymų. Palaukite minutę ir bandykite vėl.'
  if (/email not confirmed/i.test(msg)) return 'El. paštas dar nepatvirtintas.'
  if (/failed to fetch|network/i.test(msg)) return 'Nepavyko susisiekti su serveriu. Patikrinkite interneto ryšį.'
  return 'Kažkas nepavyko: ' + msg
}
