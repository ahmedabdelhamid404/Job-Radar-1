import { initializeApp } from 'firebase/app'
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
} from 'firebase/auth'
import {
  connectFirestoreEmulator,
  getFirestore,
} from 'firebase/firestore'
import {
  connectFunctionsEmulator,
  getFunctions,
} from 'firebase/functions'
import {
  connectStorageEmulator,
  getStorage,
} from 'firebase/storage'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'demo-job-radar',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ??
    'job-radar-43817.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'job-radar-43817',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ??
    'job-radar-43817.appspot.com',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? 'demo-job-radar',
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export const functions = getFunctions(app, 'europe-west1')
export const storage = getStorage(app)
export const googleProvider = new GoogleAuthProvider()

declare global {
  interface Window {
    __JOB_RADAR_EMULATORS_CONNECTED__?: boolean
  }
}

if (
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_FIREBASE_EMULATORS !== 'false' &&
  !window.__JOB_RADAR_EMULATORS_CONNECTED__
) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', {
    disableWarnings: true,
  })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)
  connectStorageEmulator(storage, '127.0.0.1', 9199)
  window.__JOB_RADAR_EMULATORS_CONNECTED__ = true
}
