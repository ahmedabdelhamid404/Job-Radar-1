import { useMutation } from '@tanstack/react-query'
import {
  BriefcaseBusiness,
  ChevronDown,
  ExternalLink,
  Filter,
  Loader2,
  MessageSquare,
  Play,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { DashboardLayout, PageHeader } from '../components/DashboardLayout'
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
  const { profile, user } = useAuth()
  const [activeStatus, setActiveStatus] = useState<JobStatus>('new')
  const [marketFilter, setMarketFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [minScore, setMinScore] = useState(0)
  const [filtersOpen, setFiltersOpen] = useState(false)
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
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        <PageHeader
          title="Dashboard"
          eyebrow="Overview"
          actions={
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-glow transition-all duration-200 hover:bg-primary/90 hover:shadow-glow-lg active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              onClick={() => scanMutation.mutate()}
              disabled={scanMutation.isPending}
            >
              {scanMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
              Run scan
            </button>
          }
        />

        {/* Scan feedback */}
        {scanMutation.data ? (
          <div className="mb-6 animate-fade-in-up rounded-lg border border-secondary/30 bg-secondary/10 px-4 py-3 text-sm text-secondary">
            Gathered {scanMutation.data.gathered}; new {scanMutation.data.new}.
            {Object.keys(scanMutation.data.sourceErrors).length
              ? ` Some sources failed: ${Object.keys(scanMutation.data.sourceErrors).join(', ')}.`
              : ''}
          </div>
        ) : null}

        {scanMutation.error ? (
          <div className="mb-6 animate-fade-in-up rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {scanMutation.error.message}
          </div>
        ) : null}

        {/* Status tabs */}
        <nav className="mb-6 flex flex-wrap gap-2 animate-fade-in-up" style={{ animationDelay: '50ms' }} aria-label="Job status">
          {JOB_STATUSES.map((status) => (
            <button
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ${
                activeStatus === status
                  ? 'bg-primary text-primary-foreground shadow-glow'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
              key={status}
              type="button"
              onClick={() => setActiveStatus(status)}
            >
              {statusLabels[status]}
              <span className={`text-xs tabular-nums ${activeStatus === status ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                {counts[status]}
              </span>
            </button>
          ))}
        </nav>

        {/* Filters */}
        <div className="mb-6 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
          <button
            className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            type="button"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            Filters
            <ChevronDown className={`h-3 w-3 transition-transform duration-200 ${filtersOpen ? 'rotate-180' : ''}`} />
          </button>

          {filtersOpen ? (
            <div className="mt-3 flex flex-wrap items-end gap-4 rounded-xl border border-border/40 bg-card/50 backdrop-blur-sm p-4 animate-fade-in-up">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">Market</span>
                <select
                  className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40"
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
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">Source</span>
                <select
                  className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40"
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
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">Min score</span>
                <input
                  className="h-10 w-24 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40"
                  type="number"
                  min={0}
                  max={100}
                  value={minScore}
                  onChange={(event) => setMinScore(Number(event.target.value))}
                />
              </label>
            </div>
          ) : null}
        </div>

        {/* Job list */}
        {jobsQuery.isLoading ? (
          <div className="grid min-h-48 place-items-center">
            <div className="flex items-center gap-3 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="text-sm">Loading jobs...</span>
            </div>
          </div>
        ) : null}

        {!jobsQuery.isLoading && visibleJobs.length === 0 ? (
          <div className="grid min-h-48 place-items-center rounded-xl border border-dashed border-border/50 bg-card/30">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">No jobs yet.</p>
              <p className="mt-1 text-xs text-muted-foreground/60">Run a scan to discover new opportunities.</p>
            </div>
          </div>
        ) : null}

        <div className="grid gap-4">
          {visibleJobs.map((job, index) => (
            <JobCard
              key={job.id}
              job={job}
              index={index}
              updating={statusMutation.isPending}
              onStatusChange={(status) =>
                statusMutation.mutate({ jobId: job.id, status })
              }
            />
          ))}
        </div>
      </div>
    </DashboardLayout>
  )
}

function JobCard({
  job,
  index,
  onStatusChange,
  updating,
}: {
  job: Job
  index: number
  onStatusChange: (status: JobStatus) => void
  updating: boolean
}) {
  const matched = job.matched.slice(0, 5)
  const highScore = job.score >= 80

  return (
    <article
      className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-5 transition-all duration-300 hover:shadow-card-hover hover:-translate-y-0.5 animate-fade-in-up"
      style={{ animationDelay: `${Math.min(index * 60, 400)}ms` }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {[job.source, job.market, job.remote || 'onsite', formatAge(job.posted)].map((tag, i) => (
              <span className="text-xs font-medium text-muted-foreground bg-muted/40 rounded-full px-2 py-0.5" key={i}>
                {tag}
              </span>
            ))}
          </div>
          <h2 className="font-display text-lg font-semibold text-foreground">
            {job.title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {job.company || 'Unknown company'} · {job.location || 'Remote'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Score circle */}
          <div
            className={`grid h-12 w-12 place-items-center rounded-full text-sm font-bold transition-shadow duration-300 ${
              highScore
                ? 'bg-primary/15 text-primary score-glow'
                : 'bg-muted text-foreground'
            }`}
            title={formatScoreBreakdown(job.scoreBreakdown)}
          >
            {job.score}
          </div>
          <select
            className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40"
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

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <BriefcaseBusiness className="h-4 w-4 text-primary/70" aria-hidden="true" />
        <span className="text-sm text-muted-foreground">{job.cv} CV</span>
        {matched.map((skill) => (
          <span
            className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
            key={skill}
          >
            {skill}
          </span>
        ))}
      </div>

      <p className="mt-3 text-sm leading-relaxed text-muted-foreground line-clamp-2">{job.pitch}</p>

      {job.url ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97]"
            to={`/jobs/${job.id}`}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            AI help
          </Link>
          <a
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97]"
            href={job.url}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Apply
          </a>
        </div>
      ) : (
        <Link
          className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97]"
          to={`/jobs/${job.id}`}
        >
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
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
