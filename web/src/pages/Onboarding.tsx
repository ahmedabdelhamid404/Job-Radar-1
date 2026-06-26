import { CheckCircle2, LogOut } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'

export function Onboarding() {
  const { profile, signOutUser } = useAuth()

  if (profile?.onboarded) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10 text-slate-950">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-2xl flex-col justify-center">
        <div className="flex items-center gap-3 text-teal-700">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          <span className="text-sm font-semibold">Profile created</span>
        </div>
        <h1 className="mt-5 text-3xl font-semibold tracking-normal">
          Onboarding
        </h1>
        <p className="mt-3 max-w-xl text-base leading-7 text-slate-600">
          Your account is ready for profile setup.
        </p>
        <button
          className="mt-8 inline-flex h-10 w-fit items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
          type="button"
          onClick={signOutUser}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </section>
    </main>
  )
}
