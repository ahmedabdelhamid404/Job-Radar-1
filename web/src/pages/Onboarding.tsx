import { useMutation } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogOut,
  Save,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import {
  defaultAi,
  defaultAlerts,
  defaultProfile,
  defaultSources,
} from '../auth/profile'
import {
  completeOnboarding,
  saveSecrets,
  type AiSettings,
  type AlertSettings,
  type ProfileSettings,
  type SecretSettings,
} from '../lib/queries'
import { ProfileForm } from './settings/Profile'

type SourceConfig = {
  enabled: boolean
  kind?: string
  actorId?: string
  input?: Record<string, unknown>
}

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

const steps = ['Profile', 'Credentials', 'Sources', 'Finish'] as const

export function Onboarding() {
  const { profile, signOutUser, user } = useAuth()
  const navigate = useNavigate()
  const [stepIndex, setStepIndex] = useState(0)
  const [profileForm, setProfileForm] = useState<ProfileSettings>(defaultProfile)
  const [timezone, setTimezone] = useState('Africa/Cairo')
  const [secrets, setSecrets] = useState<SecretSettings>(emptySecrets)
  const [alerts, setAlerts] = useState<AlertSettings>(defaultAlerts)
  const [ai, setAi] = useState<AiSettings>(defaultAi)
  const [sources, setSources] = useState<Record<string, SourceConfig>>(
    defaultSources,
  )

  useEffect(() => {
    setProfileForm({
      ...defaultProfile,
      ...(profile?.profile ?? {}),
      workStyle: {
        ...defaultProfile.workStyle,
        ...(profile?.profile?.workStyle ?? {}),
      },
      markets: {
        ...defaultProfile.markets,
        ...(profile?.profile?.markets ?? {}),
      },
    })
    setTimezone(profile?.timezone ?? 'Africa/Cairo')
    setAlerts({
      telegram: {
        ...defaultAlerts.telegram,
        ...(profile?.alerts?.telegram ?? {}),
      },
      email: {
        ...defaultAlerts.email,
        to: profile?.email ?? '',
        ...(profile?.alerts?.email ?? {}),
      },
    })
    setAi({
      ...defaultAi,
      ...(profile?.ai ?? {}),
    })
    setSources({
      ...defaultSources,
      ...(profile?.sources ?? {}),
    })
  }, [profile])

  const enabledSources = useMemo(
    () => Object.values(sources).filter((source) => source.enabled).length,
    [sources],
  )

  const finishMutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        throw new Error('Missing user')
      }
      await saveSecrets(user.uid, secrets)
      await completeOnboarding(
        user.uid,
        profileForm,
        timezone,
        alerts,
        ai,
        sources,
      )
      navigate('/', { replace: true })
    },
  })

  if (profile?.onboarded) {
    return <Navigate to="/" replace />
  }

  const activeStep = steps[stepIndex]

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-8 text-slate-950">
      <section className="mx-auto max-w-5xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-3 text-teal-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span className="text-sm font-semibold">Profile created</span>
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-normal">
              Onboarding
            </h1>
          </div>
          <button
            className="inline-flex h-10 w-fit items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
            type="button"
            onClick={signOutUser}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </header>

        <nav className="mb-5 grid gap-2 sm:grid-cols-4" aria-label="Onboarding">
          {steps.map((step, index) => (
            <button
              className={`h-10 rounded border text-sm font-semibold ${
                index === stepIndex
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
              key={step}
              type="button"
              onClick={() => setStepIndex(index)}
            >
              {index + 1}. {step}
            </button>
          ))}
        </nav>

        {activeStep === 'Profile' ? (
          <ProfileForm
            form={profileForm}
            timezone={timezone}
            onFormChange={setProfileForm}
            onTimezoneChange={setTimezone}
          />
        ) : null}

        {activeStep === 'Credentials' ? (
          <CredentialsStep
            ai={ai}
            alerts={alerts}
            secrets={secrets}
            setAi={setAi}
            setAlerts={setAlerts}
            setSecrets={setSecrets}
          />
        ) : null}

        {activeStep === 'Sources' ? (
          <SourcesStep sources={sources} setSources={setSources} />
        ) : null}

        {activeStep === 'Finish' ? (
          <section className="grid gap-4 border border-slate-200 bg-white p-5">
            <h2 className="text-xl font-semibold tracking-normal">
              Ready to start
            </h2>
            <div className="grid gap-2 text-sm text-slate-600">
              <p>Headline: {profileForm.headline || 'Not set'}</p>
              <p>Enabled sources: {enabledSources}</p>
              <p>Telegram hours: {alerts.telegram.sendHours.join(', ') || 'None'}</p>
              <p>AI model: {ai.enabled ? ai.model : 'Disabled'}</p>
            </div>
          </section>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            className="inline-flex h-10 items-center gap-2 rounded border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>

          {stepIndex < steps.length - 1 ? (
            <button
              className="inline-flex h-10 items-center gap-2 rounded bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
              type="button"
              onClick={() =>
                setStepIndex((current) =>
                  Math.min(steps.length - 1, current + 1),
                )
              }
            >
              Next
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              className="inline-flex h-10 items-center gap-2 rounded bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              onClick={() => finishMutation.mutate()}
              disabled={finishMutation.isPending}
            >
              {finishMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              Finish
            </button>
          )}
        </div>

        {finishMutation.error ? (
          <p className="mt-4 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {finishMutation.error.message}
          </p>
        ) : null}
      </section>
    </main>
  )
}

function CredentialsStep({
  ai,
  alerts,
  secrets,
  setAi,
  setAlerts,
  setSecrets,
}: {
  ai: AiSettings
  alerts: AlertSettings
  secrets: SecretSettings
  setAi: (ai: AiSettings) => void
  setAlerts: (alerts: AlertSettings) => void
  setSecrets: (secrets: SecretSettings) => void
}) {
  return (
    <section className="grid gap-5 border border-slate-200 bg-white p-5">
      <div className="grid gap-4 md:grid-cols-2">
        <SecretInput
          label="Apify token"
          value={secrets.apifyToken}
          onChange={(apifyToken) => setSecrets({ ...secrets, apifyToken })}
        />
        <SecretInput
          label="Bynara API key"
          value={secrets.bynaraKey}
          onChange={(bynaraKey) => setSecrets({ ...secrets, bynaraKey })}
        />
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          Bynara base URL
          <input
            className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
            value={secrets.bynaraBaseUrl}
            onChange={(event) =>
              setSecrets({ ...secrets, bynaraBaseUrl: event.target.value })
            }
          />
        </label>
        <SecretInput
          label="Telegram bot token"
          value={secrets.telegramBotToken}
          onChange={(telegramBotToken) =>
            setSecrets({ ...secrets, telegramBotToken })
          }
        />
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          Telegram chat ID
          <input
            className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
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

      <div className="grid gap-3 rounded border border-slate-200 bg-slate-50 p-3">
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
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 md:grid-cols-12">
          {Array.from({ length: 24 }, (_, hour) => (
            <HourToggle
              checked={alerts.telegram.sendHours.includes(hour)}
              hour={hour}
              key={hour}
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
          ))}
        </div>
      </div>

      <label className="flex min-h-10 items-center gap-3 text-sm font-semibold text-slate-700">
        <input
          className="h-5 w-5 accent-teal-700"
          type="checkbox"
          checked={ai.enabled}
          onChange={(event) => setAi({ ...ai, enabled: event.target.checked })}
        />
        AI help enabled
      </label>
    </section>
  )
}

function SourcesStep({
  setSources,
  sources,
}: {
  setSources: (sources: Record<string, SourceConfig>) => void
  sources: Record<string, SourceConfig>
}) {
  return (
    <section className="grid gap-4 border border-slate-200 bg-white p-5">
      {Object.entries(sources).map(([id, source]) => (
        <label
          className="flex min-h-12 items-center justify-between gap-4 rounded border border-slate-200 px-3 text-sm font-semibold text-slate-800"
          key={id}
        >
          <span>{sourceLabel(id)}</span>
          <input
            className="h-5 w-5 accent-teal-700"
            type="checkbox"
            checked={source.enabled}
            onChange={(event) =>
              setSources({
                ...sources,
                [id]: { ...source, enabled: event.target.checked },
              })
            }
          />
        </label>
      ))}
    </section>
  )
}

function SecretInput({
  label,
  onChange,
  value,
}: {
  label: string
  onChange: (value: string) => void
  value: string
}) {
  return (
    <label className="grid gap-1 text-sm font-semibold text-slate-700">
      {label}
      <input
        className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
        type="password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

function HourToggle({
  checked,
  hour,
  onChange,
}: {
  checked: boolean
  hour: number
  onChange: () => void
}) {
  return (
    <label className="grid h-9 place-items-center rounded border border-slate-300 bg-white text-sm font-semibold text-slate-700">
      <input
        className="sr-only"
        type="checkbox"
        checked={checked}
        onChange={onChange}
      />
      <span className={checked ? 'text-teal-700' : ''}>{hour}</span>
    </label>
  )
}

function toggleHour(hours: number[], hour: number) {
  if (hours.includes(hour)) {
    return hours.filter((item) => item !== hour)
  }
  return [...hours, hour].sort((a, b) => a - b)
}

function sourceLabel(id: string) {
  const labels: Record<string, string> = {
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
  return labels[id] ?? id
}
