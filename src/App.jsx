import { NavLink, Route, Routes } from 'react-router-dom'
import { isSupabaseConfigured, supabase } from './lib/supabase.js'
import { useAuth } from './lib/auth.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import Explore from './pages/Explore.jsx'
import Illusions from './pages/Illusions.jsx'
import IllusionPage from './pages/IllusionPage.jsx'
import Oddities from './pages/Oddities.jsx'
import MyMuseum from './pages/MyMuseum.jsx'
import Exhibit from './pages/Exhibit.jsx'
import Museums from './pages/Museums.jsx'
import MuseumPage from './pages/MuseumPage.jsx'
import Login from './pages/Login.jsx'
import NotFound from './pages/NotFound.jsx'

const links = [
  { to: '/', label: 'Atrasti', end: true },
  { to: '/keistenybes', label: 'Keistenybės' },
  { to: '/iliuzijos', label: 'Iliuzijos' },
  { to: '/muziejai', label: 'Muziejai' },
  { to: '/mano-muziejus', label: 'Mano muziejus' },
]

export default function App() {
  const { user } = useAuth()

  return (
    <div className="shell">
      <header className="topbar">
        <NavLink to="/" className="brand">Oddity Cabinet</NavLink>
        <nav className="nav">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>{l.label}</NavLink>
          ))}
        </nav>
        {user ? (
          <div className="account">
            <span className="account-email" title={user.email}>{user.email}</span>
            <button className="nav-login" onClick={() => supabase.auth.signOut()}>Atsijungti</button>
          </div>
        ) : (
          <NavLink to="/prisijungti" className="nav-login">Prisijungti</NavLink>
        )}
      </header>

      {!isSupabaseConfigured && (
        <p className="banner" role="alert">
          Trūksta Supabase nustatymų: sukurkite <code>.env.local</code> pagal <code>.env.example</code>.
        </p>
      )}

      <main className="page">
        <Routes>
          <Route path="/" element={<Explore />} />
          <Route path="/iliuzijos" element={<Illusions />} />
          <Route path="/iliuzijos/:id" element={<IllusionPage />} />
          <Route path="/keistenybes" element={<Oddities />} />
          <Route path="/eksponatas/:source/:id" element={<Exhibit />} />
          <Route path="/muziejai" element={<Museums />} />
          <Route path="/muziejai/:id" element={<MuseumPage />} />
          <Route path="/mano-muziejus" element={<RequireAuth><MyMuseum /></RequireAuth>} />
          <Route path="/prisijungti" element={<Login />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <footer className="footer">
        Eksponatai iš viešų muziejų ir mokslo duomenų bazių. Prie kiekvieno nurodomas šaltinis ir licencija.
        <span className="footer-decor"> Šoninės lentynos sugeneruotos su Krea 2 Turbo modeliu (Forge Neo).</span>
      </footer>
    </div>
  )
}
