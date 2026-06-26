import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'

export function ProtectedRoute() {
  const location = useLocation()
  const { error, loading, signOutUser, user } = useAuth()

  if (loading) {
    return <FullPageStatus label="Loading" />
  }

  if (error) {
    return <FullPageStatus label={error} action={signOutUser} />
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}

export function OnboardedRoute() {
  const { error, loading, profile, signOutUser } = useAuth()

  if (loading) {
    return <FullPageStatus label="Loading" />
  }

  if (error) {
    return <FullPageStatus label={error} action={signOutUser} />
  }

  if (!profile?.onboarded) {
    return <Navigate to="/onboarding" replace />
  }

  return <Outlet />
}

function FullPageStatus({
  action,
  label,
}: {
  action?: () => Promise<void>
  label: string
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-6 text-slate-700">
      <div className="max-w-md text-center">
        <p className="text-sm font-medium">{label}</p>
        {action ? (
          <button
            className="mt-4 h-10 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800"
            type="button"
            onClick={() => void action()}
          >
            Sign out
          </button>
        ) : null}
      </div>
    </main>
  )
}
