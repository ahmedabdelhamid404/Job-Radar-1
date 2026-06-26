import { useMutation, useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Loader2,
  Save,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { defaultAi, defaultAlerts } from '../../auth/profile'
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
    <main className="min-h-screen bg-slate-50 px-6 py-8 text-slate-950">
      <section className="mx-auto max-w-4xl">
        <SettingsHeader
          eyebrow="Credentials"
          title="Account keys"
          description="Store your own Apify and AI provider keys for this Firebase user."
        />

        <div className="grid gap-4 border border-slate-200 bg-white p-5">
          {secretsQuery.isLoading ? (
            <div className="grid min-h-24 place-items-center text-sm text-slate-600">
              Loading
            </div>
          ) : null}

          <label className="grid gap-1 text-sm font-semibold text-slate-700">
            Apify token
            <input
              className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
              type="password"
              autoComplete="off"
              value={form.apifyToken}
              onChange={(event) =>
                setForm({ ...form, apifyToken: event.target.value })
              }
            />
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              Bynara API key
              <input
                className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
                type="password"
                autoComplete="off"
                value={form.bynaraKey}
                onChange={(event) =>
                  setForm({ ...form, bynaraKey: event.target.value })
                }
              />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              Bynara base URL
              <input
                className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
                type="url"
                value={form.bynaraBaseUrl}
                onChange={(event) =>
                  setForm({ ...form, bynaraBaseUrl: event.target.value })
                }
              />
            </label>
          </div>

          <div className="grid gap-4 border-t border-slate-200 pt-4 md:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              Telegram bot token
              <input
                className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
                type="password"
                autoComplete="off"
                value={form.telegramBotToken}
                onChange={(event) =>
                  setForm({ ...form, telegramBotToken: event.target.value })
                }
              />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              Telegram chat ID
              <input
                className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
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
            <label className="flex min-h-10 items-center gap-3 text-sm font-semibold text-slate-700">
              <input
                className="h-5 w-5 accent-teal-700"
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
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              Timezone
              <input
                className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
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

          <div className="grid gap-3 rounded border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Clock className="h-4 w-4" aria-hidden="true" />
              Telegram send hours
            </div>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 md:grid-cols-12">
              {Array.from({ length: 24 }, (_, hour) => (
                <label
                  className="flex h-9 items-center justify-center rounded border border-slate-300 bg-white text-sm font-semibold text-slate-700"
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
                  <span
                    className={
                      alerts.telegram.sendHours.includes(hour)
                        ? 'text-teal-700'
                        : ''
                    }
                  >
                    {hour}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid gap-4 border-t border-slate-200 pt-4 md:grid-cols-2">
            <label className="flex min-h-10 items-center gap-3 text-sm font-semibold text-slate-700">
              <input
                className="h-5 w-5 accent-teal-700"
                type="checkbox"
                checked={ai.enabled}
                onChange={(event) =>
                  setAi({ ...ai, enabled: event.target.checked })
                }
              />
              AI help enabled
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              AI model
              <select
                className="h-10 rounded border border-slate-300 bg-white px-3 text-sm font-normal text-slate-950"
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

          <div className="flex flex-wrap items-center gap-3">
            <button
              className="inline-flex h-10 items-center gap-2 rounded bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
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
              className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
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
              className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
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

          {saveMessage ? (
            <p className="text-sm font-semibold text-teal-700">{saveMessage}</p>
          ) : null}
          {saveMutation.error ? (
            <p className="text-sm font-semibold text-red-700">
              {saveMutation.error.message}
            </p>
          ) : null}
          {validateMutation.data ? (
            <ValidationResult result={validateMutation.data} />
          ) : null}
          {validateMutation.error ? (
            <p className="text-sm font-semibold text-red-700">
              {validateMutation.error.message}
            </p>
          ) : null}
          {telegramMessage ? (
            <p className="text-sm font-semibold text-teal-700">
              {telegramMessage}
            </p>
          ) : null}
        </div>
      </section>
    </main>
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
    <div className="grid gap-2 rounded border border-slate-200 bg-slate-50 p-3 text-sm">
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
    <p className={value ? 'text-teal-700' : 'text-red-700'}>
      {label}: {value ? 'connected' : error || 'not connected'}
    </p>
  )
}

function SettingsHeader({
  description,
  eyebrow,
  title,
}: {
  description: string
  eyebrow: string
  title: string
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
      <div>
        <p className="text-sm font-semibold text-teal-700">{eyebrow}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-normal">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{description}</p>
      </div>
      <Link
        className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
        to="/"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Dashboard
      </Link>
    </header>
  )
}
