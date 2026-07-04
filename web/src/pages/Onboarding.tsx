import { useMutation } from '@tanstack/react-query'
import type { User } from 'firebase/auth'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  LogOut,
  Radar,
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
  normalizeProfile,
} from '../auth/profile'
import { CvExtractReview } from '../components/CvExtractReview'
import {
  extractCvProfile,
  mergeExtraction,
  type CvExtraction,
} from '../lib/cvExtract'
import { extractCvText } from '../lib/cvParser'
import {
  applyCvExtraction,
  completeOnboarding,
  saveCvParsedText,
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

const steps = ['CV', 'Profile', 'Credentials', 'Sources', 'Finish'] as const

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
    setProfileForm(normalizeProfile(profile?.profile))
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
    <main className="noise-bg min-h-screen px-6 py-8 relative">
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[400px] w-[600px] rounded-full bg-primary/[0.04] blur-[120px]" />

      <section className="mx-auto max-w-4xl relative z-10">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 animate-fade-in-up">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15">
                <Radar className="h-5 w-5 text-primary" />
              </div>
              <span className="text-sm font-medium text-primary">Setup</span>
            </div>
            <h1 className="font-display text-2xl font-bold lg:text-3xl">
              Welcome to Job Radar
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Let's set up your profile in a few steps.
            </p>
          </div>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-muted-foreground transition-all duration-200 hover:bg-white/10 hover:text-foreground active:scale-[0.97]"
            type="button"
            onClick={signOutUser}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </header>

        {/* Step progress */}
        <nav className="mb-8 animate-fade-in-up" style={{ animationDelay: '50ms' }} aria-label="Onboarding">
          <div className="flex items-center gap-1">
            {steps.map((step, index) => (
              <button
                key={step}
                type="button"
                onClick={() => setStepIndex(index)}
                className="flex-1 group"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all duration-200 ${
                      index < stepIndex
                        ? 'bg-secondary text-secondary-foreground'
                        : index === stepIndex
                          ? 'bg-primary text-primary-foreground shadow-glow'
                          : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {index < stepIndex ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      index + 1
                    )}
                  </div>
                  <span className={`text-sm font-medium hidden sm:block ${index === stepIndex ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {step}
                  </span>
                </div>
                <div
                  className={`h-1 rounded-full transition-all duration-300 ${
                    index < stepIndex
                      ? 'bg-secondary'
                      : index === stepIndex
                        ? 'bg-primary'
                        : 'bg-muted/50'
                  }`}
                />
              </button>
            ))}
          </div>
        </nav>

        {/* Step content */}
        <div className="animate-fade-in-up" style={{ animationDelay: '100ms' }}>
          {activeStep === 'CV' ? (
            <CvStep
              profileForm={profileForm}
              setProfileForm={setProfileForm}
              user={user}
            />
          ) : null}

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
            <section className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6">
              <h2 className="font-display text-xl font-semibold mb-4">
                Ready to start
              </h2>
              <div className="grid gap-3 text-sm text-muted-foreground">
                <div className="flex items-center justify-between rounded-lg bg-muted/30 px-4 py-3">
                  <span>Headline</span>
                  <span className="font-medium text-foreground">{profileForm.headline || 'Not set'}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-muted/30 px-4 py-3">
                  <span>Enabled sources</span>
                  <span className="font-medium text-foreground">{enabledSources}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-muted/30 px-4 py-3">
                  <span>Telegram hours</span>
                  <span className="font-medium text-foreground">{alerts.telegram.sendHours.join(', ') || 'None'}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-muted/30 px-4 py-3">
                  <span>AI model</span>
                  <span className="font-medium text-foreground">{ai.enabled ? ai.model : 'Disabled'}</span>
                </div>
              </div>
            </section>
          ) : null}
        </div>

        {/* Navigation */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>

          {stepIndex < steps.length - 1 ? (
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-glow transition-all duration-200 hover:bg-primary/90 hover:shadow-glow-lg active:scale-[0.97]"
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
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-glow transition-all duration-200 hover:bg-primary/90 hover:shadow-glow-lg active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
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
          <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {finishMutation.error.message}
          </div>
        ) : null}
      </section>
    </main>
  )
}

function CvStep({
  profileForm,
  setProfileForm,
  user,
}: {
  profileForm: ProfileSettings
  setProfileForm: (profile: ProfileSettings) => void
  user: User | null
}) {
  const [file, setFile] = useState<File | null>(null)
  const [extraction, setExtraction] = useState<CvExtraction | null>(null)
  const [applied, setApplied] = useState(false)

  const parseMutation = useMutation({
    mutationFn: async () => {
      if (!file) {
        throw new Error('Choose a CV file first.')
      }
      const text = await extractCvText(file)
      if (user) {
        await saveCvParsedText(user.uid, text)
      }
      const result = await extractCvProfile(text)
      setExtraction(result.extraction)
      setApplied(false)
    },
  })

  const applyMutation = useMutation({
    mutationFn: async () => {
      if (!extraction) {
        throw new Error('Parse your CV first.')
      }
      const merged = mergeExtraction(profileForm, extraction)
      setProfileForm(merged)
      if (user) {
        await applyCvExtraction(user.uid, merged, {
          ...extraction,
          method: 'deterministic',
        })
      }
      setApplied(true)
    },
  })

  const error = parseMutation.error || applyMutation.error

  return (
    <div className="grid gap-6">
      <section className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 grid gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold">
            Start from your CV
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload it and we prefill your search profile — or skip and fill the
            next step by hand.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border/60 bg-white/5 px-4 text-sm font-medium text-foreground transition-all duration-200 hover:bg-white/10 active:scale-[0.97]">
            <FileText className="h-4 w-4" aria-hidden="true" />
            {file?.name || 'Choose a CV file'}
            <input
              className="sr-only"
              type="file"
              accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-glow transition-all duration-200 hover:bg-primary/90 hover:shadow-glow-lg active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            disabled={!file || parseMutation.isPending}
            onClick={() => parseMutation.mutate()}
          >
            {parseMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileText className="h-4 w-4" aria-hidden="true" />
            )}
            Parse CV
          </button>
          {applied ? (
            <p className="text-sm font-medium text-secondary">
              Applied — review it on the next step.
            </p>
          ) : null}
        </div>
        {error ? (
          <p className="text-sm font-medium text-destructive">{error.message}</p>
        ) : null}
      </section>

      {extraction ? (
        <CvExtractReview
          applying={applyMutation.isPending}
          extraction={extraction}
          method="deterministic"
          onApply={() => applyMutation.mutate()}
          onChange={setExtraction}
        />
      ) : null}
    </div>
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
    <section className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 grid gap-5">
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
        <label className="grid gap-1.5 text-sm">
          <span className="font-medium text-muted-foreground">Bynara base URL</span>
          <input
            className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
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
        <label className="grid gap-1.5 text-sm">
          <span className="font-medium text-muted-foreground">Telegram chat ID</span>
          <input
            className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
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

      {/* Telegram hours */}
      <div className="rounded-lg border border-border/40 bg-muted/20 p-4 grid gap-3">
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
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 md:grid-cols-12">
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

      <label className="flex items-center gap-3 text-sm font-medium text-muted-foreground cursor-pointer">
        <input
          className="h-4 w-4 rounded border-border accent-primary"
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
    <section className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 grid gap-3">
      {Object.entries(sources).map(([id, source]) => (
        <label
          className="flex items-center justify-between gap-4 rounded-lg border border-border/40 bg-muted/20 px-4 py-3 text-sm font-medium text-foreground cursor-pointer transition-colors hover:bg-muted/30"
          key={id}
        >
          <span>{sourceLabel(id)}</span>
          <div className="relative">
            <input
              className="sr-only peer"
              type="checkbox"
              checked={source.enabled}
              onChange={(event) =>
                setSources({
                  ...sources,
                  [id]: { ...source, enabled: event.target.checked },
                })
              }
            />
            <div className="h-6 w-11 rounded-full bg-muted transition-colors peer-checked:bg-primary" />
            <div className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-foreground shadow-sm transition-transform peer-checked:translate-x-5" />
          </div>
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
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium text-muted-foreground">{label}</span>
      <input
        className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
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
    <label
      className={`grid h-9 place-items-center rounded-md text-xs font-semibold cursor-pointer transition-all duration-200 ${
        checked
          ? 'bg-primary/20 text-primary border border-primary/40'
          : 'bg-muted/30 text-muted-foreground border border-transparent hover:bg-muted/50'
      }`}
    >
      <input
        className="sr-only"
        type="checkbox"
        checked={checked}
        onChange={onChange}
      />
      {hour}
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
    linkedinPosts: 'LinkedIn Posts',
    indeed: 'Indeed',
    wuzzuf: 'Wuzzuf',
    bayt: 'Bayt',
  }
  return labels[id] ?? id
}
