import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { ArrowRight, CheckCircle2, Loader2, LogOut } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { db } from '../lib/firebase'

export function Onboarding() {
  const { profile, signOutUser, user } = useAuth()
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (profile?.onboarded) {
    return <Navigate to="/" replace />
  }

  async function openDashboard() {
    if (!user) {
      return
    }

    setError('')
    setSaving(true)

    try {
      await updateDoc(doc(db, 'users', user.uid), {
        onboarded: true,
        updatedAt: serverTimestamp(),
      })
      navigate('/', { replace: true })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not continue')
    } finally {
      setSaving(false)
    }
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

        {error ? (
          <p className="mt-5 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            className="inline-flex h-10 w-fit items-center gap-2 rounded bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            onClick={openDashboard}
            disabled={saving}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            )}
            Open dashboard
          </button>
          <button
            className="inline-flex h-10 w-fit items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
            type="button"
            onClick={signOutUser}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </section>
    </main>
  )
}
