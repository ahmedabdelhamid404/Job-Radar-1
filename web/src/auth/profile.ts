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
  headline: '',
  summaryNotes: '',
  skills: [],
  seniority: 'senior',
  mustHaveAny: [],
  excludeTerms: [],
  excludeStacks: [],
  workStyle: {
    remote: true,
    hybrid: true,
    onsite: false,
  },
  targetCountries: ['Egypt'],
  searchQueries: [],
  maxAgeDays: 7,
}

// upgrades old Firestore docs in memory; saving the Profile form persists the new shape
export function normalizeProfile(
  raw?: Record<string, unknown> | null,
): ProfileSettings {
  const source = raw ?? {}
  const workStyle = asRecord(source.workStyle)
  const hybrid =
    typeof workStyle.hybrid === 'boolean'
      ? workStyle.hybrid
      : typeof workStyle.hybridEgypt === 'boolean'
        ? workStyle.hybridEgypt
        : defaultProfile.workStyle.hybrid

  const targetCountries = stringList(source.targetCountries)
  if (targetCountries.length === 0) {
    targetCountries.push('Egypt')
  }
  if (
    workStyle.hybridEgypt === true &&
    !targetCountries.some((country) => country.toLowerCase() === 'egypt')
  ) {
    targetCountries.push('Egypt')
  }

  return {
    headline: asString(source.headline),
    summaryNotes: asString(source.summaryNotes),
    skills: stringList(source.skills),
    seniority: asString(source.seniority) || defaultProfile.seniority,
    mustHaveAny: stringList(source.mustHaveAny),
    excludeTerms: stringList(source.excludeTerms),
    excludeStacks: stringList(source.excludeStacks),
    workStyle: {
      remote: workStyle.remote !== false,
      hybrid,
      onsite: workStyle.onsite === true,
    },
    targetCountries,
    searchQueries: stringList(source.searchQueries),
    maxAgeDays: clampMaxAge(source.maxAgeDays),
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function asString(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function stringList(value: unknown) {
  if (!Array.isArray(value)) {
    return []
  }
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
}

function clampMaxAge(value: unknown) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 1) {
    return defaultProfile.maxAgeDays
  }
  return Math.min(60, Math.round(parsed))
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
  linkedinPosts: 'harvestapi/linkedin-post-search',
  indeed: 'borderline/indeed-scraper',
  wuzzuf: 'blackfalcondata/wuzzuf-scraper',
  bayt: 'blackfalcondata/bayt-scraper',
} as const

// no static keyword/location — the profile provides them; input keeps tuning only
export const defaultSources = {
  linkedin: {
    enabled: true,
    kind: 'apify',
    actorId: DEFAULT_APIFY_ACTORS.linkedin,
    input: { rows: 50 },
  },
  linkedinPosts: {
    enabled: true,
    kind: 'apify',
    actorId: DEFAULT_APIFY_ACTORS.linkedinPosts,
    input: { rows: 50 },
  },
  wuzzuf: {
    enabled: true,
    kind: 'apify',
    actorId: DEFAULT_APIFY_ACTORS.wuzzuf,
    input: { rows: 50 },
  },
  indeed: {
    enabled: true,
    kind: 'apify',
    actorId: DEFAULT_APIFY_ACTORS.indeed,
    input: { rows: 50 },
  },
  bayt: {
    enabled: false,
    kind: 'apify',
    actorId: DEFAULT_APIFY_ACTORS.bayt,
    input: { rows: 50 },
  },
  remoteok: { enabled: true },
  remotive: { enabled: true },
  arbeitnow: { enabled: true },
  jobicy: { enabled: true },
  weworkremotely: { enabled: true },
  himalayas: { enabled: true },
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
