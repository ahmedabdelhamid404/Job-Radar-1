import { useMutation, useQuery } from '@tanstack/react-query'
import {
  Clock,
  ExternalLink,
  Loader2,
  Save,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthProvider'
import { defaultAi, defaultAlerts } from '../../auth/profile'
import { DashboardLayout, PageHeader } from '../../components/DashboardLayout'
import {
  getSecrets,
  saveAlertAndAiSettings,
  saveSecrets,
  type AiSettings,
  type AlertSettings,
  type SecretSettings,
} from '../../lib/queries'

const emptySecrets: SecretSettings = {
  apifyToken: '',
  bynaraKey: '',
  bynaraBaseUrl: 'https://router.bynara.id/v1',
  aiBaseUrl: '',
  aiApiKey: '',
  telegramBotToken: '',
  smtp: {
    host: '',
    port: 587,
    user: '',
    pass: '',
  },
}

const telegramWorkflowUrl =
  'https://github.com/AbdelrahmanSaeed146/Job-Radar/actions/workflows/hourly-dispatch.yml'

export function CredentialsSettings() {
  const { user, profile } = useAuth()
  const [form, setForm] = useState<SecretSettings>(emptySecrets)
  const [alerts, setAlerts] = useState<AlertSettings>(defaultAlerts)
  const [ai, setAi] = useState<AiSettings>(defaultAi)
  const [timezone, setTimezone] = useState('Africa/Cairo')
  const [saveMessage, setSaveMessage] = useState('')
  const [telegramMessage, setTelegramMessage] = useState('')

  const secretsQuery = useQuery({
    queryKey: user ? ['secrets', user.uid] : ['secrets', 'anonymous'],
    queryFn: () => (user ? getSecrets(user.uid) : Promise.resolve(emptySecrets)),
    enabled: Boolean(user),
  })

  useEffect(() => {
    if (secretsQuery.data) {
      setForm(secretsQuery.data)
    }
  }, [secretsQuery.data])

  useEffect(() => {
    const profileAlerts = profile?.alerts ?? {}
    const telegram = profileAlerts.telegram ?? {}
    const email = profileAlerts.email ?? {}
    setAlerts({
      telegram: {
        enabled: Boolean(telegram.enabled ?? defaultAlerts.telegram.enabled),
        chatId: telegram.chatId ?? '',
        sendHours: Array.isArray(telegram.sendHours)
          ? telegram.sendHours.map(Number)
          : defaultAlerts.telegram.sendHours,
      },
      email: {
        enabled: Boolean(email.enabled ?? defaultAlerts.email.enabled),
        to: email.to ?? profile?.email ?? '',
      },
    })
    setAi({
      enabled: Boolean(profile?.ai?.enabled ?? defaultAi.enabled),
      model: profile?.ai?.model ?? defaultAi.model,
    })
    setTimezone(profile?.timezone ?? 'Africa/Cairo')
  }, [profile])

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        throw new Error('Missing user')
      }
      await saveSecrets(user.uid, form)
      await saveAlertAndAiSettings(user.uid, alerts, ai, timezone)
      setSaveMessage('Credentials saved.')
      setTelegramMessage('')
    },
  })

  const validateMutation = useMutation({
    mutationFn: () => validateLocalSetup(form),
  })

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-3xl">
        <PageHeader
          title="Account keys"
          eyebrow="Credentials"
          description="Store your own Apify and AI provider keys for this Firebase user."
        />

        <div className="grid gap-6">
          {/* API Keys */}
          <section className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 grid gap-5 animate-fade-in-up">
            {secretsQuery.isLoading ? (
              <div className="grid min-h-24 place-items-center">
                <div className="flex items-center gap-3 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">Loading...</span>
                </div>
              </div>
            ) : null}

            <label className="grid gap-1.5 text-sm">
              <span className="font-medium text-muted-foreground">Apify token</span>
              <input
                className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
                type="password"
                autoComplete="off"
                value={form.apifyToken}
                onChange={(event) =>
                  setForm({ ...form, apifyToken: event.target.value })
                }
              />
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">Bynara API key</span>
                <input
                  className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
                  type="password"
                  autoComplete="off"
                  value={form.bynaraKey}
                  onChange={(event) =>
                    setForm({ ...form, bynaraKey: event.target.value })
                  }
                />
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">Bynara base URL</span>
                <input
                  className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
                  type="url"
                  value={form.bynaraBaseUrl}
                  onChange={(event) =>
                    setForm({ ...form, bynaraBaseUrl: event.target.value })
                  }
                />
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">
                  AI base URL (CV extraction, OpenAI-compatible)
                </span>
                <input
                  className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
                  type="url"
                  placeholder="https://api.example.com/v1"
                  value={form.aiBaseUrl}
                  onChange={(event) =>
                    setForm({ ...form, aiBaseUrl: event.target.value })
                  }
                />
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">AI API key</span>
                <input
                  className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
                  type="password"
                  autoComplete="off"
                  value={form.aiApiKey}
                  onChange={(event) =>
                    setForm({ ...form, aiApiKey: event.target.value })
                  }
                />
              </label>
            </div>
          </section>

          {/* Telegram */}
          <section className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 grid gap-5 animate-fade-in-up" style={{ animationDelay: '50ms' }}>
            <h2 className="font-display text-base font-semibold">Telegram & Notifications</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">Telegram bot token</span>
                <input
                  className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
                  type="password"
                  autoComplete="off"
                  value={form.telegramBotToken}
                  onChange={(event) =>
                    setForm({ ...form, telegramBotToken: event.target.value })
                  }
                />
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">Telegram chat ID</span>
                <input
                  className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
                  type="text"
                  value={alerts.telegram.chatId}
                  onChange={(event) =>
                    setAlerts({
                      ...alerts,
                      telegram: {
                        ...alerts.telegram,
                        chatId: event.target.value,
                      },
                    })
                  }
                />
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="flex items-center gap-3 text-sm font-medium text-muted-foreground cursor-pointer">
                <input
                  className="h-4 w-4 rounded border-border accent-primary"
                  type="checkbox"
                  checked={alerts.telegram.enabled}
                  onChange={(event) =>
                    setAlerts({
                      ...alerts,
                      telegram: {
                        ...alerts.telegram,
                        enabled: event.target.checked,
                      },
                    })
                  }
                />
                Telegram alerts enabled
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">Timezone</span>
                <input
                  className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
                  type="text"
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                  onBlur={() => {
                    if (profile?.timezone !== timezone && user) {
                      void saveAlertAndAiSettings(user.uid, alerts, ai, timezone)
                    }
                  }}
                />
              </label>
            </div>

            {/* Hour grid */}
            <div className="rounded-lg border border-border/40 bg-muted/20 p-4 grid gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Clock className="h-4 w-4" aria-hidden="true" />
                Telegram send hours
              </div>
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 md:grid-cols-12">
                {Array.from({ length: 24 }, (_, hour) => (
                  <label
                    className={`grid h-9 place-items-center rounded-md text-xs font-semibold cursor-pointer transition-all duration-200 ${
                      alerts.telegram.sendHours.includes(hour)
                        ? 'bg-primary/20 text-primary border border-primary/40'
                        : 'bg-muted/30 text-muted-foreground border border-transparent hover:bg-muted/50'
                    }`}
                    key={hour}
                  >
                    <input
                      className="sr-only"
                      type="checkbox"
                      checked={alerts.telegram.sendHours.includes(hour)}
                      onChange={() =>
                        setAlerts({
                          ...alerts,
                          telegram: {
                            ...alerts.telegram,
                            sendHours: toggleHour(alerts.telegram.sendHours, hour),
                          },
                        })
                      }
                    />
                    {hour}
                  </label>
                ))}
              </div>
            </div>
          </section>

          {/* AI Settings */}
          <section className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 grid gap-5 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
            <h2 className="font-display text-base font-semibold">AI Configuration</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="flex items-center gap-3 text-sm font-medium text-muted-foreground cursor-pointer">
                <input
                  className="h-4 w-4 rounded border-border accent-primary"
                  type="checkbox"
                  checked={ai.enabled}
                  onChange={(event) =>
                    setAi({ ...ai, enabled: event.target.checked })
                  }
                />
                AI help enabled
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-muted-foreground">AI model</span>
                <select
                  className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40"
                  value={ai.model}
                  onChange={(event) => setAi({ ...ai, model: event.target.value })}
                >
                  <option value="mimo-v2.5-free">mimo-v2.5-free</option>
                  <option value="mimo-v2.5-pro-free">mimo-v2.5-pro-free</option>
                  <option value="mistral-large">mistral-large</option>
                  <option value="mistral-medium-3-5">mistral-medium-3-5</option>
                </select>
              </label>
            </div>
          </section>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 animate-fade-in-up" style={{ animationDelay: '150ms' }}>
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-glow transition-all duration-200 hover:bg-primary/90 hover:shadow-glow-lg active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              Save
            </button>
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              onClick={() => validateMutation.mutate()}
              disabled={validateMutation.isPending}
            >
              {validateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              Check setup
            </button>
            <a
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97]"
              href={telegramWorkflowUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() =>
                setTelegramMessage(
                  'Save first, then run the GitHub workflow with force_send=true to test Telegram.',
                )
              }
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Open Telegram workflow
            </a>
          </div>

          {/* Feedback messages */}
          {saveMessage ? (
            <p className="text-sm font-medium text-secondary">{saveMessage}</p>
          ) : null}
          {saveMutation.error ? (
            <p className="text-sm font-medium text-destructive">
              {saveMutation.error.message}
            </p>
          ) : null}
          {validateMutation.data ? (
            <ValidationResult result={validateMutation.data} />
          ) : null}
          {validateMutation.error ? (
            <p className="text-sm font-medium text-destructive">
              {validateMutation.error.message}
            </p>
          ) : null}
          {telegramMessage ? (
            <p className="text-sm font-medium text-secondary">
              {telegramMessage}
            </p>
          ) : null}
        </div>
      </div>
    </DashboardLayout>
  )
}

async function validateLocalSetup(secrets: SecretSettings) {
  const errors: Record<string, string> = {}
  const apify = secrets.apifyToken.trim().length > 10
  const bynara =
    secrets.bynaraKey.trim().length > 10 &&
    secrets.bynaraBaseUrl.trim().startsWith('https://')

  if (!apify) {
    errors.apify = 'Apify token is missing or too short.'
  }
  if (!bynara) {
    errors.bynara = 'Bynara key or HTTPS base URL is missing.'
  }

  return {
    apify,
    bynara,
    errors,
  }
}

function toggleHour(hours: number[], hour: number) {
  if (hours.includes(hour)) {
    return hours.filter((item) => item !== hour)
  }
  return [...hours, hour].sort((a, b) => a - b)
}

function ValidationResult({
  result,
}: {
  result: {
    apify: boolean | null
    bynara: boolean | null
    errors?: Record<string, string>
  }
}) {
  return (
    <div className="rounded-lg border border-border/40 bg-muted/20 p-4 grid gap-2 text-sm">
      <StatusLine label="Apify" value={result.apify} error={result.errors?.apify} />
      <StatusLine
        label="Bynara"
        value={result.bynara}
        error={result.errors?.bynara}
      />
    </div>
  )
}

function StatusLine({
  error,
  label,
  value,
}: {
  error?: string
  label: string
  value: boolean | null
}) {
  if (value === null) {
    return null
  }
  return (
    <div className="flex items-center gap-2">
      <div className={`h-2 w-2 rounded-full ${value ? 'bg-secondary' : 'bg-destructive'}`} />
      <span className={value ? 'text-secondary' : 'text-destructive'}>
        {label}: {value ? 'connected' : error || 'not connected'}
      </span>
    </div>
  )
}
