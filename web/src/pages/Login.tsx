import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth'
import { FirebaseError } from 'firebase/app'
import { BriefcaseBusiness, KeyRound, Loader2, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { auth, googleProvider } from '../lib/firebase'

type LocationState = {
  from?: {
    pathname?: string
  }
}

export function Login() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to="/" replace />
  }

  const state = location.state as LocationState | null
  const returnPath = state?.from?.pathname ?? '/'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const normalizedEmail = email.trim()
      if (mode === 'signup') {
        await createUserWithEmailAndPassword(auth, normalizedEmail, password)
      } else {
        await signInWithEmailAndPassword(auth, normalizedEmail, password)
      }
      navigate(returnPath, { replace: true })
    } catch (caught) {
      setError(formatAuthError(caught, mode))
    } finally {
      setSubmitting(false)
    }
  }

  async function signInWithGoogle() {
    setError('')
    setSubmitting(true)

    try {
      await signInWithPopup(auth, googleProvider)
      navigate(returnPath, { replace: true })
    } catch (caught) {
      setError(formatAuthError(caught, 'signin'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10 text-slate-950">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-sm flex-col justify-center">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded bg-teal-700 text-white">
            <BriefcaseBusiness className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-normal">Job Radar</h1>
            <p className="text-sm text-slate-600">
              {mode === 'signin' ? 'Sign in to continue' : 'Create your account'}
            </p>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded border border-slate-300 bg-white p-1">
          <button
            className={`h-9 rounded text-sm font-semibold transition ${
              mode === 'signin'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            type="button"
            onClick={() => {
              setMode('signin')
              setError('')
            }}
          >
            Sign in
          </button>
          <button
            className={`h-9 rounded text-sm font-semibold transition ${
              mode === 'signup'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            type="button"
            onClick={() => {
              setMode('signup')
              setError('')
            }}
          >
            Create account
          </button>
        </div>

        <form className="space-y-4" onSubmit={submit}>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Email</span>
            <input
              className="mt-2 h-11 w-full rounded border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value.trimStart())}
              autoComplete="email"
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Password</span>
            <input
              className="mt-2 h-11 w-full rounded border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={
                mode === 'signup' ? 'new-password' : 'current-password'
              }
              minLength={6}
              required
            />
          </label>

          {error ? (
            <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <button
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            type="submit"
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Mail className="h-4 w-4" aria-hidden="true" />
            )}
            {mode === 'signup' ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <button
          className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          type="button"
          onClick={signInWithGoogle}
          disabled={submitting}
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          Google
        </button>
      </section>
    </main>
  )
}

function formatAuthError(error: unknown, mode: 'signin' | 'signup') {
  if (!(error instanceof FirebaseError)) {
    return mode === 'signup' ? 'Account creation failed.' : 'Sign in failed.'
  }

  switch (error.code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'The email or password is incorrect for this Firebase project.'
    case 'auth/email-already-in-use':
      return 'An account already exists for this email. Use Sign in instead.'
    case 'auth/weak-password':
      return 'Use a password with at least 6 characters.'
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled in Firebase Auth.'
    case 'auth/popup-closed-by-user':
      return 'The Google sign-in popup was closed.'
    case 'auth/network-request-failed':
      return 'Could not reach Firebase Auth. Check your network or emulator settings.'
    default:
      return `${error.message} (${error.code})`
  }
}
