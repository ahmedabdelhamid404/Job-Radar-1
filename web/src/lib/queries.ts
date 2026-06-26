import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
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
} & DocumentData

const jobsKey = (uid: string) => ['jobs', uid] as const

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

export async function updateJobStatus(
  uid: string,
  jobId: string,
  status: JobStatus,
) {
  await updateDoc(doc(db, 'users', uid, 'jobs', jobId), { status })
}
