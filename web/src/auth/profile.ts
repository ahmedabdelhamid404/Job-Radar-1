import type { User } from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'

export type UserProfile = {
  email: string
  displayName: string
  timezone: string
  onboarded: boolean
}

const defaultProfile = {
  headline: 'Senior Angular / Front-end Engineer',
  summaryNotes: '',
  skills: [
    'Angular',
    'TypeScript',
    'RxJS',
    'NgRx',
    'Signals',
    'Signal Store',
    'Nx',
    'Micro Frontend',
    'SSR',
    'Hydration',
    'SCSS',
    'Sass',
    'Tailwind',
    'Bootstrap',
    'Angular Material',
    'CDK',
    'Reactive Forms',
    'REST',
    'JavaScript',
    'HTML',
    'CSS',
    'esbuild',
  ],
  seniority: 'senior',
  mustHaveAny: ['angular'],
  excludeTerms: ['intern', 'internship', 'trainee', 'graduate', 'apprentice'],
  excludeStacks: [
    '.net',
    'asp.net',
    'dotnet',
    'full stack',
    'fullstack',
    'full-stack',
    'backend',
    'back end',
    'back-end',
  ],
  workStyle: {
    remote: true,
    hybridEgypt: true,
    onsite: false,
    relocation: false,
  },
  markets: {
    remoteIntl: true,
    gulf: true,
    egypt: true,
  },
  searchQueries: [
    'angular',
    'angular developer',
    'frontend engineer',
    'front end developer',
    'senior frontend',
  ],
  maxAgeDays: 7,
}

const defaultSources = {
  remoteok: { enabled: true },
  remotive: { enabled: true },
  arbeitnow: { enabled: true },
  jobicy: { enabled: true },
  weworkremotely: { enabled: true },
  himalayas: { enabled: true },
  linkedin: {
    enabled: false,
    kind: 'apify',
    actorId: '<default>',
    input: { location: 'Egypt', rows: 50 },
  },
  indeed: {
    enabled: false,
    kind: 'apify',
    actorId: '<default>',
    input: { country: 'eg', rows: 50 },
  },
  wuzzuf: {
    enabled: false,
    kind: 'apify',
    actorId: '<default>',
    input: { rows: 50 },
  },
  bayt: {
    enabled: false,
    kind: 'apify',
    actorId: '<default>',
    input: { rows: 50 },
  },
}

export async function ensureUserProfile(user: User) {
  const ref = doc(db, 'users', user.uid)
  const snapshot = await getDoc(ref)

  if (snapshot.exists()) {
    return
  }

  await setDoc(ref, {
    email: user.email ?? '',
    displayName: user.displayName ?? '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    onboarded: false,
    profile: defaultProfile,
    sources: defaultSources,
    alerts: {
      telegram: {
        enabled: true,
        chatId: '',
        sendHours: [8, 13, 19],
        lastSentAt: null,
      },
      email: {
        enabled: false,
        to: user.email ?? '',
      },
    },
    ai: {
      enabled: true,
      model: 'mimo-v2.5-pro-free',
    },
    cv: {
      fileName: '',
      storagePath: '',
      uploadedAt: null,
      parsedText: '',
      structured: {},
    },
  })
}
