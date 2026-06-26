import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'

export function ProtectedRoute() {
  const location = useLocation()
  const { loading, user } = useAuth()

  if (loading) {
    return <FullPageStatus label="Loading" />
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}

export function OnboardedRoute() {
  const { loading, profile } = useAuth()

  if (loading) {
    return <FullPageStatus label="Loading" />
  }

  if (!profile?.onboarded) {
    return <Navigate to="/onboarding" replace />
  }

  return <Outlet />
}

function FullPageStatus({ label }: { label: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 text-slate-700">
      <p className="text-sm font-medium">{label}</p>
    </main>
  )
}
