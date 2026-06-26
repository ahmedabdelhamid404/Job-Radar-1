import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Loader2, Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { defaultSources } from '../../auth/profile'
import { saveUserSources } from '../../lib/queries'

type SourceConfig = {
  enabled: boolean
  kind?: string
  actorId?: string
  input?: Record<string, unknown>
}

const sourceLabels: Record<string, string> = {
  remoteok: 'RemoteOK',
  remotive: 'Remotive',
  arbeitnow: 'Arbeitnow',
  jobicy: 'Jobicy',
  weworkremotely: 'We Work Remotely',
  himalayas: 'Himalayas',
  linkedin: 'LinkedIn',
  indeed: 'Indeed',
  wuzzuf: 'Wuzzuf',
  bayt: 'Bayt',
}

export function SourcesSettings() {
  const { profile, user } = useAuth()
  const initialSources = useMemo(
    () => ({
      ...defaultSources,
      ...(profile?.sources ?? {}),
    }) as Record<string, SourceConfig>,
    [profile],
  )
  const [sources, setSources] = useState(initialSources)
  const [inputErrors, setInputErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    setSources(initialSources)
  }, [initialSources])

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        throw new Error('Missing user')
      }
      await saveUserSources(user.uid, sources)
    },
  })

  const apifySources = Object.entries(sources).filter(
    ([, source]) => source.kind === 'apify',
  )
  const freeSources = Object.entries(sources).filter(
    ([, source]) => source.kind !== 'apify',
  )

  function updateSource(id: string, next: SourceConfig) {
    setSources((current) => ({ ...current, [id]: next }))
  }

  function updateInput(id: string, value: string) {
    try {
      const parsed = value.trim() ? JSON.parse(value) : {}
      setInputErrors((current) => ({ ...current, [id]: '' }))
      updateSource(id, { ...sources[id], input: parsed })
    } catch {
      setInputErrors((current) => ({ ...current, [id]: 'Invalid JSON' }))
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-8 text-slate-950">
      <section className="mx-auto max-w-5xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-sm font-semibold text-teal-700">Sources</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-normal">
              Job websites
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Choose which free and Apify-backed sources run for this profile.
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

        <section className="grid gap-4 border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold tracking-normal">
            Free sources
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {freeSources.map(([id, source]) => (
              <ToggleRow
                key={id}
                label={sourceLabels[id] ?? id}
                enabled={source.enabled}
                onChange={(enabled) => updateSource(id, { ...source, enabled })}
              />
            ))}
          </div>
        </section>

        <section className="mt-5 grid gap-4 border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold tracking-normal">
            Apify sources
          </h2>
          {apifySources.map(([id, source]) => (
            <article className="grid gap-3 border-t border-slate-200 pt-4" key={id}>
              <ToggleRow
                label={sourceLabels[id] ?? id}
                enabled={source.enabled}
                onChange={(enabled) => updateSource(id, { ...source, enabled })}
              />
              <label className="grid gap-1 text-sm font-semibold text-slate-700">
                Actor ID
                <input
                  className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
                  value={source.actorId ?? ''}
                  onChange={(event) =>
                    updateSource(id, { ...source, actorId: event.target.value })
                  }
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold text-slate-700">
                Input JSON
                <textarea
                  key={JSON.stringify(source.input ?? {})}
                  className="min-h-28 rounded border border-slate-300 p-3 font-mono text-sm font-normal text-slate-950"
                  defaultValue={JSON.stringify(source.input ?? {}, null, 2)}
                  onBlur={(event) => updateInput(id, event.target.value)}
                />
              </label>
              {inputErrors[id] ? (
                <p className="text-sm font-semibold text-red-700">
                  {inputErrors[id]}
                </p>
              ) : null}
            </article>
          ))}
        </section>

        <div className="mt-5 flex items-center gap-3">
          <button
            className="inline-flex h-10 items-center gap-2 rounded bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || hasErrors(inputErrors)}
          >
            {saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            Save sources
          </button>
          {saveMutation.isSuccess ? (
            <p className="text-sm font-semibold text-teal-700">Sources saved.</p>
          ) : null}
          {saveMutation.error ? (
            <p className="text-sm font-semibold text-red-700">
              {saveMutation.error.message}
            </p>
          ) : null}
        </div>
      </section>
    </main>
  )
}

function ToggleRow({
  enabled,
  label,
  onChange,
}: {
  enabled: boolean
  label: string
  onChange: (enabled: boolean) => void
}) {
  return (
    <label className="flex min-h-12 items-center justify-between gap-4 rounded border border-slate-200 px-3 text-sm font-semibold text-slate-800">
      <span>{label}</span>
      <input
        className="h-5 w-5 accent-teal-700"
        type="checkbox"
        checked={enabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  )
}

function hasErrors(errors: Record<string, string>) {
  return Object.values(errors).some(Boolean)
}
