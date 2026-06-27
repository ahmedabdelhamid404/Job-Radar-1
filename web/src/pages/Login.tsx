import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth'
import { FirebaseError } from 'firebase/app'
import { KeyRound, Loader2, Mail, Radar } from 'lucide-react'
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
    <main className="noise-bg relative flex min-h-screen items-center justify-center px-6 py-10 overflow-hidden">
      {/* Ambient background glow */}
      <div className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[500px] rounded-full bg-primary/[0.06] blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[300px] w-[400px] rounded-full bg-secondary/[0.04] blur-[100px]" />

      <section className="relative z-10 w-full max-w-md animate-fade-in-up">
        {/* Brand header */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 shadow-glow">
            <Radar className="h-7 w-7 text-primary" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Job Radar</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === 'signin' ? 'Welcome back' : 'Create your account'}
          </p>
        </div>

        {/* Glass card */}
        <div className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-8 shadow-card">
          {/* Mode toggle */}
          <div className="mb-6 flex rounded-lg bg-muted/50 p-1">
            <button
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-all duration-200 ${
                mode === 'signin'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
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
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-all duration-200 ${
                mode === 'signup'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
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

          <form className="space-y-5" onSubmit={submit}>
            <label className="block">
              <span className="text-sm font-medium text-muted-foreground">Email</span>
              <input
                className="mt-2 flex h-11 w-full rounded-lg border border-border bg-white/5 px-4 text-sm text-foreground transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:border-primary/50 placeholder:text-muted-foreground"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value.trimStart())}
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-muted-foreground">Password</span>
              <input
                className="mt-2 flex h-11 w-full rounded-lg border border-border bg-white/5 px-4 text-sm text-foreground transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:border-primary/50 placeholder:text-muted-foreground"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={
                  mode === 'signup' ? 'new-password' : 'current-password'
                }
                placeholder="••••••••"
                minLength={6}
                required
              />
            </label>

            {error ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            ) : null}

            <button
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-glow transition-all duration-200 hover:bg-primary/90 hover:shadow-glow-lg active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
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

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border/40" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-card/60 px-3 text-muted-foreground">or</span>
            </div>
          </div>

          <button
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-border bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            onClick={signInWithGoogle}
            disabled={submitting}
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Continue with Google
          </button>
        </div>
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
