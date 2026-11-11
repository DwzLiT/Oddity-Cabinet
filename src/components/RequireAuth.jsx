import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'

// Sends signed-out visitors to the login page and brings them back afterwards.
export default function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <p className="msg" role="status">Tikrinama, ar esate prisijungę…</p>
  if (!user) return <Navigate to="/prisijungti" replace state={{ from: location.pathname }} />
  return children
}
