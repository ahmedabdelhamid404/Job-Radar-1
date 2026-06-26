import type { User } from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'

import type {
  AiSettings,
  AlertSettings,
  ProfileSettings,
} from '../lib/queries'

export type UserProfile = {
  email: string
  displayName: string
  timezone: string
  onboarded: boolean
}

export const defaultProfile: ProfileSettings = {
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

export const defaultAlerts: AlertSettings = {
  telegram: {
    enabled: true,
    chatId: '',
    sendHours: [8, 13, 19],
  },
  email: {
    enabled: false,
    to: '',
  },
}

export const defaultAi: AiSettings = {
  enabled: true,
  model: 'mimo-v2.5-pro-free',
}

export const DEFAULT_APIFY_ACTORS = {
  linkedin: 'curious_coder/linkedin-jobs-scraper',
  indeed: 'borderline/indeed-scraper',
  wuzzuf: 'blackfalcondata/wuzzuf-scraper',
  bayt: 'blackfalcondata/bayt-scraper',
} as const

export const defaultSources = {
  remoteok: { enabled: true },
  remotive: { enabled: true },
  arbeitnow: { enabled: true },
  jobicy: { enabled: true },
  weworkremotely: { enabled: true },
  himalayas: { enabled: true },
  linkedin: {
    enabled: false,
    kind: 'apify',
    actorId: DEFAULT_APIFY_ACTORS.linkedin,
    input: { keyword: 'angular', location: 'Egypt', rows: 50 },
  },
  indeed: {
    enabled: false,
    kind: 'apify',
    actorId: DEFAULT_APIFY_ACTORS.indeed,
    input: { keyword: 'angular', location: 'Egypt', country: 'eg', rows: 50 },
  },
  wuzzuf: {
    enabled: false,
    kind: 'apify',
    actorId: DEFAULT_APIFY_ACTORS.wuzzuf,
    input: { keyword: 'angular', rows: 50 },
  },
  bayt: {
    enabled: false,
    kind: 'apify',
    actorId: DEFAULT_APIFY_ACTORS.bayt,
    input: { keyword: 'angular', location: 'Egypt', rows: 50 },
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
      ...defaultAlerts,
      email: { ...defaultAlerts.email, to: user.email ?? '' },
    },
    ai: defaultAi,
    cv: {
      provider: 'cloudinary',
      fileName: '',
      storagePath: '',
      cloudinary: {},
      uploadedAt: null,
      parsedText: '',
      structured: {},
    },
  })
}
