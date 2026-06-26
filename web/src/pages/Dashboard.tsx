import { LogOut, Radar } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'

export function Dashboard() {
  const { profile, signOutUser, user } = useAuth()

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-8 text-slate-950">
      <section className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <div className="flex items-center gap-3 text-teal-700">
              <Radar className="h-5 w-5" aria-hidden="true" />
              <span className="text-sm font-semibold">Dashboard</span>
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-normal">
              Job Radar
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {profile?.email || user?.email}
            </p>
          </div>
          <button
            className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
            type="button"
            onClick={signOutUser}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </header>

        <div className="py-10">
          <p className="text-sm text-slate-600">No jobs yet.</p>
        </div>
      </section>
    </main>
  )
}
