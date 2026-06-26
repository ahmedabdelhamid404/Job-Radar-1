import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import {
  doc,
  onSnapshot,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { auth, db } from '../lib/firebase'
import { ensureUserProfile, type UserProfile } from './profile'

type AuthContextValue = {
  user: User | null
  profile: (UserProfile & DocumentData) | null
  loading: boolean
  error: string
  signOutUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<(UserProfile & DocumentData) | null>(
    null,
  )
  const [authLoading, setAuthLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let profileUnsubscribe: Unsubscribe | undefined

    const authUnsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      profileUnsubscribe?.()
      setUser(nextUser)
      setProfile(null)
      setError('')
      setAuthLoading(false)

      if (!nextUser) {
        setProfileLoading(false)
        return
      }

      setProfileLoading(true)
      try {
        await ensureUserProfile(nextUser)

        profileUnsubscribe = onSnapshot(
          doc(db, 'users', nextUser.uid),
          (snap) => {
            setProfile((snap.data() as UserProfile & DocumentData) ?? null)
            setProfileLoading(false)
          },
          (caught) => {
            setError(formatProfileError(caught))
            setProfileLoading(false)
          },
        )
      } catch (caught) {
        setError(formatProfileError(caught))
        setProfileLoading(false)
      }
    })

    return () => {
      profileUnsubscribe?.()
      authUnsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      error,
      loading: authLoading || profileLoading,
      signOutUser: () => signOut(auth),
    }),
    [authLoading, error, profile, profileLoading, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function formatProfileError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)

  if (message.includes('PERMISSION_DENIED') || message.includes('permission')) {
    return 'Firestore rejected the profile request. Check that Firestore is enabled and rules are deployed.'
  }

  if (message.includes('firestore.googleapis.com') || message.includes('disabled')) {
    return 'Cloud Firestore is not enabled for this Firebase project yet.'
  }

  return message || 'Could not load your profile.'
}

export function useAuth() {
  const value = useContext(AuthContext)

  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return value
}
