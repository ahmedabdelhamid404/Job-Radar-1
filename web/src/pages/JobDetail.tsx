import { useMutation } from '@tanstack/react-query'
import {
  ArrowLeft,
  Bot,
  ExternalLink,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { DashboardLayout } from '../components/DashboardLayout'
import { useJob, useJobChat } from '../lib/queries'

export function JobDetail() {
  const { jobId } = useParams()
  const { profile, user } = useAuth()
  const jobQuery = useJob(user?.uid, jobId)
  const chatQuery = useJobChat(user?.uid, jobId)
  const [message, setMessage] = useState('')
  const aiEnabled = profile?.ai?.enabled !== false

  const coverMutation = useMutation({
    mutationFn: sparkAiUnavailable,
  })
  const prepMutation = useMutation({
    mutationFn: sparkAiUnavailable,
  })
  const chatMutation = useMutation({
    mutationFn: async () => {
      const text = message.trim()
      if (!text) {
        throw new Error('Write a message first.')
      }
      throw new Error(
        'AI chat is not live on the Spark/no-pay path yet. Use the saved job details for now.',
      )
    },
  })

  const job = jobQuery.data
  const coverLetter = coverMutation.data?.text ?? job?.ai?.coverLetter ?? ''
  const interviewPrep = prepMutation.data?.text ?? job?.ai?.interviewPrep ?? ''
  const chatMessages = chatQuery.data ?? []
  const matched = useMemo(() => job?.matched?.slice(0, 8) ?? [], [job])
  const highScore = (job?.score ?? 0) >= 80

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 animate-fade-in-up">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-primary mb-2">
              Job detail
            </p>
            <h1 className="font-display text-2xl font-bold text-foreground lg:text-3xl">
              {job?.title || 'Loading job'}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {job?.company || ''} {job?.location ? `— ${job.location}` : ''}
            </p>
          </div>
          <Link
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97]"
            to="/"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Dashboard
          </Link>
        </header>

        {jobQuery.isLoading ? (
          <div className="grid min-h-48 place-items-center">
            <div className="flex items-center gap-3 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="text-sm">Loading...</span>
            </div>
          </div>
        ) : null}

        {!jobQuery.isLoading && !job ? (
          <div className="grid min-h-48 place-items-center rounded-xl border border-dashed border-border/50 bg-card/30">
            <p className="text-sm text-muted-foreground">Job not found.</p>
          </div>
        ) : null}

        {job ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <section className="grid gap-6">
              {/* Job overview card */}
              <article className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 animate-fade-in-up" style={{ animationDelay: '50ms' }}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="mb-3 flex flex-wrap gap-2">
                      {[job.source, job.market, job.remote || 'onsite'].map((tag, i) => (
                        <span className="text-xs font-medium text-muted-foreground bg-muted/40 rounded-full px-2.5 py-0.5" key={i}>
                          {tag}
                        </span>
                      ))}
                    </div>
                    <h2 className="font-display text-xl font-semibold">
                      {job.title}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {job.company || 'Unknown company'}
                    </p>
                  </div>
                  <div
                    className={`grid h-16 w-16 place-items-center rounded-full text-lg font-bold transition-shadow ${
                      highScore
                        ? 'bg-primary/15 text-primary score-glow animate-pulse-glow'
                        : 'bg-muted text-foreground'
                    }`}
                  >
                    {job.score}
                  </div>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  {job.pitch}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {matched.map((skill) => (
                    <span
                      className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
                      key={skill}
                    >
                      {skill}
                    </span>
                  ))}
                </div>

                {job.url ? (
                  <a
                    className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97]"
                    href={job.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    Open job
                  </a>
                ) : null}
              </article>

              {/* Description card */}
              <article className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
                <h2 className="font-display text-base font-semibold mb-3">
                  Description
                </h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {job.description || 'No description was collected.'}
                </p>
              </article>

              {/* AI panels */}
              {aiEnabled ? (
                <section className="grid gap-6">
                  <AiTextPanel
                    title="Cover letter"
                    text={coverLetter}
                    loading={coverMutation.isPending}
                    error={coverMutation.error?.message}
                    onGenerate={() => coverMutation.mutate()}
                    delay="150ms"
                  />
                  <AiTextPanel
                    title="Interview prep"
                    text={interviewPrep}
                    loading={prepMutation.isPending}
                    error={prepMutation.error?.message}
                    onGenerate={() => prepMutation.mutate()}
                    delay="200ms"
                  />
                </section>
              ) : null}
            </section>

            {/* Chat sidebar */}
            {aiEnabled ? (
              <aside className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-5 h-fit animate-fade-in-up" style={{ animationDelay: '150ms' }}>
                <div className="mb-4 flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-primary" />
                  <h2 className="font-display text-base font-semibold">
                    Job chat
                  </h2>
                </div>
                <div className="grid max-h-[32rem] gap-3 overflow-auto rounded-lg border border-border/30 bg-muted/20 p-3">
                  {chatMessages.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Ask for application advice, gaps, or interview answers.
                    </p>
                  ) : null}
                  {chatMessages.map((item) => (
                    <div
                      className={`rounded-lg p-3 text-sm leading-relaxed ${
                        item.role === 'assistant'
                          ? 'border border-primary/20 bg-primary/5 text-foreground'
                          : 'bg-muted text-foreground'
                      }`}
                      key={item.id}
                    >
                      {item.content}
                    </div>
                  ))}
                  {chatMutation.isPending ? (
                    <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Thinking
                    </div>
                  ) : null}
                </div>

                <form
                  className="mt-4 grid gap-3"
                  onSubmit={(event) => {
                    event.preventDefault()
                    chatMutation.mutate()
                  }}
                >
                  <textarea
                    className="min-h-28 rounded-lg border border-border bg-white/5 p-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50 placeholder:text-muted-foreground resize-none"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Ask about this role..."
                  />
                  <button
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-glow transition-all duration-200 hover:bg-primary/90 hover:shadow-glow-lg active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
                    type="submit"
                    disabled={chatMutation.isPending}
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Send
                  </button>
                  {chatMutation.error ? (
                    <p className="text-sm text-destructive">
                      {chatMutation.error.message}
                    </p>
                  ) : null}
                </form>
              </aside>
            ) : null}
          </div>
        ) : null}
      </div>
    </DashboardLayout>
  )
}

function AiTextPanel({
  error,
  loading,
  onGenerate,
  text,
  title,
  delay = '0ms',
}: {
  error?: string
  loading: boolean
  onGenerate: () => void
  text: string
  title: string
  delay?: string
}) {
  return (
    <article className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 animate-fade-in-up" style={{ animationDelay: delay }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold">{title}</h2>
        </div>
        <button
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
          type="button"
          onClick={onGenerate}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          )}
          Generate
        </button>
      </div>
      <pre className="mt-3 min-h-32 whitespace-pre-wrap rounded-lg border border-border/30 bg-muted/20 p-4 text-sm leading-relaxed text-muted-foreground">
        {text || 'No AI result yet.'}
      </pre>
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </article>
  )
}

async function sparkAiUnavailable(): Promise<{ text: string }> {
  throw new Error(
    'AI generation is not live on the Spark/no-pay path yet. Firebase Functions are not deployed.',
  )
}
