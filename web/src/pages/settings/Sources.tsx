import { useMutation } from '@tanstack/react-query'
import { Loader2, Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../auth/AuthProvider'
import { defaultSources } from '../../auth/profile'
import { DashboardLayout, PageHeader } from '../../components/DashboardLayout'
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
    <DashboardLayout>
      <div className="mx-auto max-w-4xl">
        <PageHeader
          title="Job websites"
          eyebrow="Sources"
          description="Choose which free and Apify-backed sources run for this profile."
        />

        {/* Apify sources */}
        <section className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 animate-fade-in-up">
          <h2 className="font-display text-base font-semibold mb-1">
            Primary sources
          </h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Apify-backed scrapers driven by your profile — search queries and
            target countries come from it on every scan.
          </p>
          <div className="grid gap-5">
            {apifySources.map(([id, source]) => (
              <article className="grid gap-3 border-t border-border/30 pt-4 first:border-0 first:pt-0" key={id}>
                <ToggleRow
                  label={sourceLabels[id] ?? id}
                  enabled={source.enabled}
                  onChange={(enabled) => updateSource(id, { ...source, enabled })}
                />
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium text-muted-foreground">Actor ID</span>
                  <input
                    className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
                    value={source.actorId ?? ''}
                    onChange={(event) =>
                      updateSource(id, { ...source, actorId: event.target.value })
                    }
                  />
                </label>
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium text-muted-foreground">Input JSON</span>
                  <textarea
                    key={JSON.stringify(source.input ?? {})}
                    className="min-h-28 rounded-lg border border-border bg-white/5 p-3 font-mono text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50 resize-none"
                    defaultValue={JSON.stringify(source.input ?? {}, null, 2)}
                    onBlur={(event) => updateInput(id, event.target.value)}
                  />
                </label>
                {inputErrors[id] ? (
                  <p className="text-sm font-medium text-destructive">
                    {inputErrors[id]}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </section>

        {/* Free feeds */}
        <section className="mt-6 rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 animate-fade-in-up" style={{ animationDelay: '50ms' }}>
          <h2 className="font-display text-base font-semibold mb-1">
            Extra remote boards
          </h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Not wired into the browser scan yet — kept for a future server mode.
          </p>
          <div className="grid gap-2 md:grid-cols-2">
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

        <div className="mt-6 flex items-center gap-3 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-glow transition-all duration-200 hover:bg-primary/90 hover:shadow-glow-lg active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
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
            <p className="text-sm font-medium text-secondary">Sources saved.</p>
          ) : null}
          {saveMutation.error ? (
            <p className="text-sm font-medium text-destructive">
              {saveMutation.error.message}
            </p>
          ) : null}
        </div>
      </div>
    </DashboardLayout>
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
    <label className="flex items-center justify-between gap-4 rounded-lg border border-border/40 bg-muted/20 px-4 py-3 text-sm font-medium text-foreground cursor-pointer transition-colors hover:bg-muted/30">
      <span>{label}</span>
      <div className="relative">
        <input
          className="sr-only peer"
          type="checkbox"
          checked={enabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <div className="h-6 w-11 rounded-full bg-muted transition-colors peer-checked:bg-primary" />
        <div className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-foreground shadow-sm transition-transform peer-checked:translate-x-5" />
      </div>
    </label>
  )
}

function hasErrors(errors: Record<string, string>) {
  return Object.values(errors).some(Boolean)
}
