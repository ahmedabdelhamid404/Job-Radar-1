import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addDoc,
  collection,
  doc,
  getDocs,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore'
import { useEffect } from 'react'
import { db } from './firebase'

export const JOB_STATUSES = [
  'new',
  'applied',
  'interviewing',
  'offer',
  'rejected',
  'dismissed',
] as const

export type JobStatus = (typeof JOB_STATUSES)[number]

export type Job = {
  id: string
  title: string
  company: string
  location: string
  url: string
  source: string
  market: string
  remote: string
  score: number
  scoreBreakdown?: Record<string, unknown>
  cv: string
  pitch: string
  matched: string[]
  posted: number | null
  status: JobStatus
  tags: string[]
  description: string
  ai?: {
    coverLetter?: string | null
    interviewPrep?: string | null
    lastChatAt?: unknown
  }
} & DocumentData

export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt?: unknown
}

export type CloudinaryCvMetadata = {
  assetId?: string
  publicId: string
  secureUrl: string
  resourceType: string
  format?: string
  bytes?: number
}

export type WorkStyle = {
  remote: boolean
  hybrid: boolean
  onsite: boolean
}

export type ProfileSettings = {
  headline: string
  summaryNotes: string
  skills: string[]
  seniority: string
  mustHaveAny: string[]
  excludeTerms: string[]
  excludeStacks: string[]
  workStyle: WorkStyle
  targetCountries: string[]
  searchQueries: string[]
  maxAgeDays: number
}

export type AlertSettings = {
  telegram: {
    enabled: boolean
    chatId: string
    sendHours: number[]
  }
  email: {
    enabled: boolean
    to: string
  }
}

export type AiSettings = {
  enabled: boolean
  model: string
}

function compactCvMetadata(metadata: CloudinaryCvMetadata): CloudinaryCvMetadata {
  return Object.fromEntries(
    Object.entries(metadata).filter(([, value]) => value !== undefined),
  ) as CloudinaryCvMetadata
}

const jobsKey = (uid: string) => ['jobs', uid] as const
const jobKey = (uid: string, jobId: string) => ['jobs', uid, jobId] as const
const chatKey = (uid: string, jobId: string) =>
  ['jobs', uid, jobId, 'chat'] as const

function jobsCollection(uid: string) {
  return collection(db, 'users', uid, 'jobs')
}

function normalizeJob(id: string, data: DocumentData): Job {
  return {
    id,
    title: data.title ?? '',
    company: data.company ?? '',
    location: data.location ?? '',
    url: data.url ?? '',
    source: data.source ?? '',
    market: data.market ?? '',
    remote: data.remote ?? '',
    score: Number(data.score ?? 0),
    scoreBreakdown: data.scoreBreakdown,
    cv: data.cv ?? '',
    pitch: data.pitch ?? '',
    matched: Array.isArray(data.matched) ? data.matched : [],
    posted: data.posted ?? null,
    status: JOB_STATUSES.includes(data.status) ? data.status : 'new',
    tags: Array.isArray(data.tags) ? data.tags : [],
    description: data.description ?? '',
    ...data,
  }
}

export function useJobs(uid: string | undefined) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!uid) {
      return undefined
    }

    const jobsQuery = query(jobsCollection(uid), orderBy('score', 'desc'))
    return onSnapshot(jobsQuery, (snapshot) => {
      queryClient.setQueryData(
        jobsKey(uid),
        snapshot.docs.map((jobDoc) => normalizeJob(jobDoc.id, jobDoc.data())),
      )
    })
  }, [queryClient, uid])

  return useQuery({
    queryKey: uid ? jobsKey(uid) : ['jobs', 'anonymous'],
    queryFn: async () => {
      if (!uid) {
        return []
      }
      const snapshot = await getDocs(
        query(jobsCollection(uid), orderBy('score', 'desc')),
      )
      return snapshot.docs.map((jobDoc) =>
        normalizeJob(jobDoc.id, jobDoc.data()),
      )
    },
    enabled: Boolean(uid),
    staleTime: 30_000,
  })
}

export function useJob(uid: string | undefined, jobId: string | undefined) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!uid || !jobId) {
      return undefined
    }

    return onSnapshot(doc(db, 'users', uid, 'jobs', jobId), (snapshot) => {
      if (snapshot.exists()) {
        queryClient.setQueryData(
          jobKey(uid, jobId),
          normalizeJob(snapshot.id, snapshot.data()),
        )
      } else {
        queryClient.setQueryData(jobKey(uid, jobId), null)
      }
    })
  }, [jobId, queryClient, uid])

  return useQuery({
    queryKey: uid && jobId ? jobKey(uid, jobId) : ['jobs', 'anonymous', 'detail'],
    queryFn: async () => {
      if (!uid || !jobId) {
        return null
      }
      const snapshot = await getDoc(doc(db, 'users', uid, 'jobs', jobId))
      return snapshot.exists() ? normalizeJob(snapshot.id, snapshot.data()) : null
    },
    enabled: Boolean(uid && jobId),
    staleTime: 30_000,
  })
}

export function useJobChat(uid: string | undefined, jobId: string | undefined) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!uid || !jobId) {
      return undefined
    }

    const messagesQuery = query(
      collection(db, 'users', uid, 'jobs', jobId, 'chat'),
      orderBy('createdAt', 'asc'),
      limit(40),
    )
    return onSnapshot(messagesQuery, (snapshot) => {
      queryClient.setQueryData(
        chatKey(uid, jobId),
        snapshot.docs.map((messageDoc) => {
          const data = messageDoc.data()
          return {
            id: messageDoc.id,
            role: data.role === 'assistant' ? 'assistant' : 'user',
            content: data.content ?? '',
            createdAt: data.createdAt,
          } satisfies ChatMessage
        }),
      )
    })
  }, [jobId, queryClient, uid])

  return useQuery({
    queryKey: uid && jobId ? chatKey(uid, jobId) : ['jobs', 'anonymous', 'chat'],
    queryFn: async () => {
      if (!uid || !jobId) {
        return []
      }
      const snapshot = await getDocs(
        query(
          collection(db, 'users', uid, 'jobs', jobId, 'chat'),
          orderBy('createdAt', 'asc'),
          limit(40),
        ),
      )
      return snapshot.docs.map((messageDoc) => {
        const data = messageDoc.data()
        return {
          id: messageDoc.id,
          role: data.role === 'assistant' ? 'assistant' : 'user',
          content: data.content ?? '',
          createdAt: data.createdAt,
        } satisfies ChatMessage
      })
    },
    enabled: Boolean(uid && jobId),
    staleTime: 10_000,
  })
}

export async function getUserDocument(uid: string): Promise<DocumentData> {
  const snapshot = await getDoc(doc(db, 'users', uid))
  return snapshot.data() ?? {}
}

export async function updateJobStatus(
  uid: string,
  jobId: string,
  status: JobStatus,
) {
  await updateDoc(doc(db, 'users', uid, 'jobs', jobId), { status })
}

export async function startScanRun(uid: string, trigger = 'manual') {
  const runRef = await addDoc(collection(db, 'users', uid, 'runs'), {
    trigger,
    startedAt: serverTimestamp(),
    finishedAt: null,
    sourceCounts: {},
    sourceErrors: {},
    gathered: 0,
    newCount: 0,
    error: null,
  })
  return runRef.id
}

export async function finishScanRun(
  uid: string,
  runId: string,
  payload: {
    sourceCounts: Record<string, number>
    sourceErrors: Record<string, string>
    gathered: number
    newCount: number
    error?: string | null
  },
) {
  await updateDoc(doc(db, 'users', uid, 'runs', runId), {
    finishedAt: serverTimestamp(),
    sourceCounts: payload.sourceCounts,
    sourceErrors: payload.sourceErrors,
    gathered: payload.gathered,
    newCount: payload.newCount,
    error: payload.error ?? null,
  })
}

export async function insertNewJobs(uid: string, jobs: Job[]) {
  let newCount = 0
  const batch = writeBatch(db)

  for (const job of jobs) {
    const jobRef = doc(db, 'users', uid, 'jobs', job.id)
    const snapshot = await getDoc(jobRef)
    if (snapshot.exists()) {
      continue
    }
    newCount += 1
    batch.set(jobRef, {
      ...job,
      firstSeen: serverTimestamp(),
      lastSeen: serverTimestamp(),
    })
  }

  if (newCount > 0) {
    await batch.commit()
  }

  return newCount
}

export type SecretSettings = {
  apifyToken: string
  bynaraKey: string
  bynaraBaseUrl: string
  aiBaseUrl: string
  aiApiKey: string
  telegramBotToken: string
  smtp: {
    host: string
    port: number
    user: string
    pass: string
  }
}

export async function getSecrets(uid: string): Promise<SecretSettings> {
  const snapshot = await getDoc(doc(db, 'secrets', uid))
  const data = snapshot.data() ?? {}
  const smtp = data.smtp ?? {}

  return {
    apifyToken: data.apifyToken ?? '',
    bynaraKey: data.bynaraKey ?? '',
    bynaraBaseUrl: data.bynaraBaseUrl ?? 'https://router.bynara.id/v1',
    aiBaseUrl: data.aiBaseUrl ?? '',
    aiApiKey: data.aiApiKey ?? '',
    telegramBotToken: data.telegramBotToken ?? '',
    smtp: {
      host: smtp.host ?? '',
      port: Number(smtp.port ?? 587),
      user: smtp.user ?? '',
      pass: smtp.pass ?? '',
    },
  }
}

export async function saveSecrets(uid: string, secrets: SecretSettings) {
  await setDoc(
    doc(db, 'secrets', uid),
    {
      ...secrets,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function saveUserSources(
  uid: string,
  sources: Record<string, unknown>,
) {
  await updateDoc(doc(db, 'users', uid), {
    sources,
    updatedAt: serverTimestamp(),
  })
}

export async function saveProfileSettings(
  uid: string,
  profile: ProfileSettings,
  timezone: string,
) {
  await updateDoc(doc(db, 'users', uid), {
    profile: normalizeProfileSettings(profile),
    timezone: timezone.trim() || 'Africa/Cairo',
    updatedAt: serverTimestamp(),
  })
}

export async function saveAlertAndAiSettings(
  uid: string,
  alerts: AlertSettings,
  ai: AiSettings,
  timezone?: string,
) {
  const payload: Record<string, unknown> = {
    alerts: {
      telegram: {
        enabled: Boolean(alerts.telegram.enabled),
        chatId: alerts.telegram.chatId.trim(),
        sendHours: normalizeHours(alerts.telegram.sendHours),
      },
      email: {
        enabled: Boolean(alerts.email.enabled),
        to: alerts.email.to.trim(),
      },
    },
    ai: {
      enabled: Boolean(ai.enabled),
      model: ai.model.trim() || 'mimo-v2.5-pro-free',
    },
    updatedAt: serverTimestamp(),
  }
  if (timezone !== undefined) {
    payload.timezone = timezone.trim() || 'Africa/Cairo'
  }

  await updateDoc(doc(db, 'users', uid), payload)
}

export async function completeOnboarding(
  uid: string,
  profile: ProfileSettings,
  timezone: string,
  alerts: AlertSettings,
  ai: AiSettings,
  sources: Record<string, unknown>,
) {
  await updateDoc(doc(db, 'users', uid), {
    profile: normalizeProfileSettings(profile),
    timezone: timezone.trim() || 'Africa/Cairo',
    alerts: {
      telegram: {
        enabled: Boolean(alerts.telegram.enabled),
        chatId: alerts.telegram.chatId.trim(),
        sendHours: normalizeHours(alerts.telegram.sendHours),
      },
      email: {
        enabled: Boolean(alerts.email.enabled),
        to: alerts.email.to.trim(),
      },
    },
    ai: {
      enabled: Boolean(ai.enabled),
      model: ai.model.trim() || 'mimo-v2.5-pro-free',
    },
    sources,
    onboarded: true,
    updatedAt: serverTimestamp(),
  })
}

export async function saveCvMetadata(
  uid: string,
  fileName: string,
  metadata: CloudinaryCvMetadata,
  parsedText = '',
) {
  const cloudinary = compactCvMetadata(metadata)

  await updateDoc(doc(db, 'users', uid), {
    'cv.provider': 'cloudinary',
    'cv.fileName': fileName,
    'cv.storagePath': '',
    'cv.cloudinary': cloudinary,
    'cv.uploadedAt': serverTimestamp(),
    'cv.parsedText': parsedText,
    'cv.parsedAt': serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

function normalizeProfileSettings(profile: ProfileSettings): ProfileSettings {
  return {
    headline: profile.headline.trim(),
    summaryNotes: profile.summaryNotes.trim(),
    skills: normalizeStringList(profile.skills),
    seniority: profile.seniority.trim() || 'senior',
    mustHaveAny: normalizeStringList(profile.mustHaveAny),
    excludeTerms: normalizeStringList(profile.excludeTerms),
    excludeStacks: normalizeStringList(profile.excludeStacks),
    workStyle: {
      remote: Boolean(profile.workStyle.remote),
      hybrid: Boolean(profile.workStyle.hybrid),
      onsite: Boolean(profile.workStyle.onsite),
    },
    targetCountries: normalizeStringList(profile.targetCountries).length
      ? normalizeStringList(profile.targetCountries)
      : ['Egypt'],
    searchQueries: normalizeStringList(profile.searchQueries),
    maxAgeDays: Math.max(1, Math.min(60, Number(profile.maxAgeDays) || 7)),
  }
}

function normalizeStringList(values: string[]) {
  return values.map((value) => value.trim()).filter(Boolean)
}

function normalizeHours(hours: number[]) {
  return [...new Set(hours.map((hour) => Number(hour)))]
    .filter((hour) => Number.isInteger(hour) && hour >= 0 && hour <= 23)
    .sort((a, b) => a - b)
}

export async function saveCvParsedText(uid: string, parsedText: string) {
  await updateDoc(doc(db, 'users', uid), {
    'cv.parsedText': parsedText,
    'cv.parsedAt': serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

// user-confirmed merge of a CV extraction: profile + cv.structured in one write
export async function applyCvExtraction(
  uid: string,
  profile: ProfileSettings,
  structured: Record<string, unknown>,
) {
  await updateDoc(doc(db, 'users', uid), {
    profile: normalizeProfileSettings(profile),
    'cv.structured': structured,
    updatedAt: serverTimestamp(),
  })
}
