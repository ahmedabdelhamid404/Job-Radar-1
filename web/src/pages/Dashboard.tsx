import { useMutation } from '@tanstack/react-query'
import {
  BriefcaseBusiness,
  ExternalLink,
  FileText,
  Filter,
  Loader2,
  LogOut,
  MessageSquare,
  Play,
  Radar,
  Settings,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { runClientScan } from '../lib/clientScan'
import type { UserDocument } from '../lib/scoring'
import {
  JOB_STATUSES,
  updateJobStatus,
  useJobs,
  type Job,
  type JobStatus,
} from '../lib/queries'

const statusLabels: Record<JobStatus, string> = {
  new: 'Inbox',
  applied: 'Applied',
  interviewing: 'Interviewing',
  offer: 'Offer',
  rejected: 'Rejected',
  dismissed: 'Dismissed',
}

const EMPTY_JOBS: Job[] = []

export function Dashboard() {
  const { profile, signOutUser, user } = useAuth()
  const [activeStatus, setActiveStatus] = useState<JobStatus>('new')
  const [marketFilter, setMarketFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [minScore, setMinScore] = useState(0)
  const jobsQuery = useJobs(user?.uid)

  const scanMutation = useMutation({
    mutationFn: () => {
      if (!user || !profile) {
        throw new Error('Missing user profile.')
      }
      return runClientScan(user.uid, profile as UserDocument)
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({
      jobId,
      status,
    }: {
      jobId: string
      status: JobStatus
    }) => {
      if (!user) {
        throw new Error('Missing user')
      }
      return updateJobStatus(user.uid, jobId, status)
    },
  })

  const jobs = jobsQuery.data ?? EMPTY_JOBS
  const counts = useMemo(() => {
    return Object.fromEntries(
      JOB_STATUSES.map((status) => [
        status,
        jobs.filter((job) => job.status === status).length,
      ]),
    ) as Record<JobStatus, number>
  }, [jobs])

  const markets = useMemo(
    () => uniqueValues(jobs.map((job) => job.market).filter(Boolean)),
    [jobs],
  )
  const sources = useMemo(
    () => uniqueValues(jobs.map((job) => job.source).filter(Boolean)),
    [jobs],
  )

  const visibleJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (job.status !== activeStatus) {
        return false
      }
      if (marketFilter !== 'all' && job.market !== marketFilter) {
        return false
      }
      if (sourceFilter !== 'all' && job.source !== sourceFilter) {
        return false
      }
      return job.score >= minScore
    })
  }, [activeStatus, jobs, marketFilter, minScore, sourceFilter])

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-8 text-slate-950">
      <section className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <div className="flex items-center gap-3 text-teal-700">
              <Radar className="h-5 w-5" aria-hidden="true" />
              <span className="text-sm font-semibold">Dashboard</span>
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-normal">
              Job Radar
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {profile?.email || user?.email}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
              to="/settings/cv"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              CV
            </Link>
            <Link
              className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
              to="/settings/profile"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              Profile
            </Link>
            <Link
              className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
              to="/settings/sources"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              Sources
            </Link>
            <Link
              className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
              to="/settings/credentials"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              Credentials
            </Link>
            <button
              className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
              type="button"
              onClick={signOutUser}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 py-6">
          <nav className="flex flex-wrap gap-2" aria-label="Job status">
            {JOB_STATUSES.map((status) => (
              <button
                className={`h-10 rounded border px-3 text-sm font-semibold transition ${
                  activeStatus === status
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
                key={status}
                type="button"
                onClick={() => setActiveStatus(status)}
              >
                {statusLabels[status]} {counts[status]}
              </button>
            ))}
          </nav>

          <button
            className="inline-flex h-10 items-center gap-2 rounded bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            onClick={() => scanMutation.mutate()}
            disabled={scanMutation.isPending}
          >
            {scanMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            Run scan now
          </button>
        </div>

        {scanMutation.data ? (
          <p className="mb-4 rounded border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-800">
            Gathered {scanMutation.data.gathered}; new {scanMutation.data.new}.
            {Object.keys(scanMutation.data.sourceErrors).length
              ? ` Some sources failed: ${Object.keys(scanMutation.data.sourceErrors).join(', ')}.`
              : ''}
          </p>
        ) : null}

        {scanMutation.error ? (
          <p className="mb-4 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {scanMutation.error.message}
          </p>
        ) : null}

        <section className="mb-5 flex flex-wrap items-end gap-3 border-b border-slate-200 pb-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Filter className="h-4 w-4" aria-hidden="true" />
            Filters
          </div>
          <label className="grid gap-1 text-sm text-slate-600">
            Market
            <select
              className="h-10 rounded border border-slate-300 bg-white px-3 text-sm text-slate-900"
              value={marketFilter}
              onChange={(event) => setMarketFilter(event.target.value)}
            >
              <option value="all">All</option>
              {markets.map((market) => (
                <option key={market} value={market}>
                  {market}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm text-slate-600">
            Source
            <select
              className="h-10 rounded border border-slate-300 bg-white px-3 text-sm text-slate-900"
              value={sourceFilter}
              onChange={(event) => setSourceFilter(event.target.value)}
            >
              <option value="all">All</option>
              {sources.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm text-slate-600">
            Min score
            <input
              className="h-10 w-24 rounded border border-slate-300 bg-white px-3 text-sm text-slate-900"
              type="number"
              min={0}
              max={100}
              value={minScore}
              onChange={(event) => setMinScore(Number(event.target.value))}
            />
          </label>
        </section>

        {jobsQuery.isLoading ? (
          <div className="grid min-h-48 place-items-center text-sm text-slate-600">
            Loading
          </div>
        ) : null}

        {!jobsQuery.isLoading && visibleJobs.length === 0 ? (
          <div className="grid min-h-48 place-items-center border border-dashed border-slate-300 bg-white text-sm text-slate-600">
            No jobs yet.
          </div>
        ) : null}

        <div className="grid gap-3">
          {visibleJobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              updating={statusMutation.isPending}
              onStatusChange={(status) =>
                statusMutation.mutate({ jobId: job.id, status })
              }
            />
          ))}
        </div>
      </section>
    </main>
  )
}

function JobCard({
  job,
  onStatusChange,
  updating,
}: {
  job: Job
  onStatusChange: (status: JobStatus) => void
  updating: boolean
}) {
  const matched = job.matched.slice(0, 5)

  return (
    <article className="border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase text-slate-500">
            <span>{job.source}</span>
            <span>{job.market}</span>
            <span>{job.remote || 'onsite'}</span>
            <span>{formatAge(job.posted)}</span>
          </div>
          <h2 className="text-lg font-semibold tracking-normal text-slate-950">
            {job.title}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {job.company || 'Unknown company'} · {job.location || 'Remote'}
          </p>
        </div>

        <div className="flex items-center gap-3">
        <div
          className="grid h-12 w-12 place-items-center rounded bg-slate-900 text-sm font-bold text-white"
          title={formatScoreBreakdown(job.scoreBreakdown)}
        >
          {job.score}
        </div>
          <select
            className="h-10 rounded border border-slate-300 bg-white px-3 text-sm text-slate-900"
            value={job.status}
            disabled={updating}
            onChange={(event) => onStatusChange(event.target.value as JobStatus)}
          >
            {JOB_STATUSES.map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <BriefcaseBusiness className="h-4 w-4 text-teal-700" aria-hidden="true" />
        <span>{job.cv} CV</span>
        {matched.map((skill) => (
          <span
            className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700"
            key={skill}
          >
            {skill}
          </span>
        ))}
      </div>

      <p className="mt-3 text-sm leading-6 text-slate-600">{job.pitch}</p>

      {job.url ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            className="inline-flex h-9 items-center gap-2 rounded border border-slate-300 px-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
            to={`/jobs/${job.id}`}
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            AI help
          </Link>
          <a
            className="inline-flex h-9 items-center gap-2 rounded border border-slate-300 px-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
            href={job.url}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Apply
          </a>
        </div>
      ) : (
        <Link
          className="mt-4 inline-flex h-9 items-center gap-2 rounded border border-slate-300 px-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
          to={`/jobs/${job.id}`}
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          AI help
        </Link>
      )}
    </article>
  )
}

function uniqueValues(values: string[]) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b))
}

function formatAge(posted: number | null) {
  if (!posted) {
    return 'unknown age'
  }

  const seconds = Math.max(0, Date.now() / 1000 - posted)
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m`
  }
  if (seconds < 86400) {
    return `${Math.floor(seconds / 3600)}h`
  }
  return `${Math.floor(seconds / 86400)}d`
}

function formatScoreBreakdown(breakdown: Record<string, unknown> | undefined) {
  if (!breakdown) {
    return 'No score breakdown saved yet.'
  }

  const lines = Object.entries(breakdown)
    .filter(([, value]) => {
      if (Array.isArray(value)) {
        return value.length > 0
      }
      return Boolean(value)
    })
    .slice(0, 8)
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)

  return lines.length ? lines.join('\n') : 'No active score signals.'
}
