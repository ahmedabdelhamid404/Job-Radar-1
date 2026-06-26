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
import {
  generateCoverLetter,
  generateInterviewPrep,
  sendAiChat,
} from '../lib/api'
import { useJob, useJobChat } from '../lib/queries'

export function JobDetail() {
  const { jobId } = useParams()
  const { profile, user } = useAuth()
  const jobQuery = useJob(user?.uid, jobId)
  const chatQuery = useJobChat(user?.uid, jobId)
  const [message, setMessage] = useState('')
  const aiEnabled = profile?.ai?.enabled !== false

  const coverMutation = useMutation({
    mutationFn: () => generateCoverLetter(requiredJobId(jobId)),
  })
  const prepMutation = useMutation({
    mutationFn: () => generateInterviewPrep(requiredJobId(jobId)),
  })
  const chatMutation = useMutation({
    mutationFn: async () => {
      const text = message.trim()
      if (!text) {
        throw new Error('Write a message first.')
      }
      setMessage('')
      return sendAiChat(requiredJobId(jobId), text)
    },
  })

  const job = jobQuery.data
  const coverLetter = coverMutation.data?.text ?? job?.ai?.coverLetter ?? ''
  const interviewPrep = prepMutation.data?.text ?? job?.ai?.interviewPrep ?? ''
  const chatMessages = chatQuery.data ?? []
  const matched = useMemo(() => job?.matched?.slice(0, 8) ?? [], [job])

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-8 text-slate-950">
      <section className="mx-auto max-w-6xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-sm font-semibold text-teal-700">Job detail</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-normal">
              {job?.title || 'Loading job'}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {job?.company || ''} {job?.location ? `- ${job.location}` : ''}
            </p>
          </div>
          <Link
            className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
            to="/"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Dashboard
          </Link>
        </header>

        {jobQuery.isLoading ? (
          <div className="grid min-h-48 place-items-center text-sm text-slate-600">
            Loading
          </div>
        ) : null}

        {!jobQuery.isLoading && !job ? (
          <div className="grid min-h-48 place-items-center border border-dashed border-slate-300 bg-white text-sm text-slate-600">
            Job not found.
          </div>
        ) : null}

        {job ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
            <section className="grid gap-5">
              <article className="border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="mb-3 flex flex-wrap gap-2 text-xs font-semibold uppercase text-slate-500">
                      <span>{job.source}</span>
                      <span>{job.market}</span>
                      <span>{job.remote || 'onsite'}</span>
                    </div>
                    <h2 className="text-xl font-semibold tracking-normal">
                      {job.title}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      {job.company || 'Unknown company'}
                    </p>
                  </div>
                  <div className="grid h-14 w-14 place-items-center rounded bg-slate-900 text-base font-bold text-white">
                    {job.score}
                  </div>
                </div>

                <p className="mt-4 text-sm leading-6 text-slate-700">
                  {job.pitch}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {matched.map((skill) => (
                    <span
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700"
                      key={skill}
                    >
                      {skill}
                    </span>
                  ))}
                </div>

                {job.url ? (
                  <a
                    className="mt-5 inline-flex h-10 items-center gap-2 rounded border border-slate-300 px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
                    href={job.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    Open job
                  </a>
                ) : null}
              </article>

              <article className="border border-slate-200 bg-white p-5">
                <h2 className="text-base font-semibold tracking-normal">
                  Description
                </h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {job.description || 'No description was collected.'}
                </p>
              </article>

              {aiEnabled ? (
                <section className="grid gap-5">
                  <AiTextPanel
                    title="Cover letter"
                    text={coverLetter}
                    loading={coverMutation.isPending}
                    error={coverMutation.error?.message}
                    onGenerate={() => coverMutation.mutate()}
                  />
                  <AiTextPanel
                    title="Interview prep"
                    text={interviewPrep}
                    loading={prepMutation.isPending}
                    error={prepMutation.error?.message}
                    onGenerate={() => prepMutation.mutate()}
                  />
                </section>
              ) : null}
            </section>

            {aiEnabled ? (
              <aside className="border border-slate-200 bg-white p-5">
                <div className="mb-4 flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-teal-700" />
                  <h2 className="text-base font-semibold tracking-normal">
                    Job chat
                  </h2>
                </div>
                <div className="grid max-h-[32rem] gap-3 overflow-auto border border-slate-200 bg-slate-50 p-3">
                  {chatMessages.length === 0 ? (
                    <p className="text-sm text-slate-600">
                      Ask for application advice, gaps, or interview answers.
                    </p>
                  ) : null}
                  {chatMessages.map((item) => (
                    <div
                      className={`rounded border p-3 text-sm leading-6 ${
                        item.role === 'assistant'
                          ? 'border-teal-100 bg-white text-slate-700'
                          : 'border-slate-200 bg-slate-900 text-white'
                      }`}
                      key={item.id}
                    >
                      {item.content}
                    </div>
                  ))}
                  {chatMutation.isPending ? (
                    <div className="inline-flex items-center gap-2 text-sm text-slate-600">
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
                    className="min-h-28 rounded border border-slate-300 p-3 text-sm text-slate-950"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                  />
                  <button
                    className="inline-flex h-10 items-center justify-center gap-2 rounded bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                    type="submit"
                    disabled={chatMutation.isPending}
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Send
                  </button>
                  {chatMutation.error ? (
                    <p className="text-sm font-semibold text-red-700">
                      {chatMutation.error.message}
                    </p>
                  ) : null}
                </form>
              </aside>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  )
}

function AiTextPanel({
  error,
  loading,
  onGenerate,
  text,
  title,
}: {
  error?: string
  loading: boolean
  onGenerate: () => void
  text: string
  title: string
}) {
  return (
    <article className="border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-normal">{title}</h2>
        </div>
        <button
          className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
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
      <pre className="mt-3 min-h-32 whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700">
        {text || 'No AI result yet.'}
      </pre>
      {error ? <p className="mt-2 text-sm font-semibold text-red-700">{error}</p> : null}
    </article>
  )
}

function requiredJobId(jobId: string | undefined) {
  if (!jobId) {
    throw new Error('Missing job id.')
  }
  return jobId
}
