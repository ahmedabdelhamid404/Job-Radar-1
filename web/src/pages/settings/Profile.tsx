import { useMutation } from '@tanstack/react-query'
import { Loader2, Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthProvider'
import { defaultProfile } from '../../auth/profile'
import { DashboardLayout, PageHeader } from '../../components/DashboardLayout'
import {
  saveProfileSettings,
  type ProfileSettings as ProfileSettingsValue,
} from '../../lib/queries'

export function ProfileSettings() {
  const { profile, user } = useAuth()
  const [form, setForm] = useState<ProfileSettingsValue>(defaultProfile)
  const [timezone, setTimezone] = useState('Africa/Cairo')

  useEffect(() => {
    setForm({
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
  }, [profile])

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        throw new Error('Missing user')
      }
      await saveProfileSettings(user.uid, form, timezone)
    },
  })

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl">
        <PageHeader
          title="Search profile"
          eyebrow="Profile"
          description="Tune the job matching profile used for scans and AI help."
        />

        <ProfileForm
          form={form}
          timezone={timezone}
          onFormChange={setForm}
          onTimezoneChange={setTimezone}
        />

        <div className="mt-6 flex flex-wrap items-center gap-3 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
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
            Save profile
          </button>
          {saveMutation.isSuccess ? (
            <p className="text-sm font-medium text-secondary">Profile saved.</p>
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

export function ProfileForm({
  form,
  onFormChange,
  onTimezoneChange,
  timezone,
}: {
  form: ProfileSettingsValue
  onFormChange: (form: ProfileSettingsValue) => void
  onTimezoneChange: (timezone: string) => void
  timezone: string
}) {
  return (
    <section className="grid gap-6 animate-fade-in-up" style={{ animationDelay: '50ms' }}>
      {/* Basic info */}
      <div className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 grid gap-5">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium text-muted-foreground">Headline</span>
            <input
              className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
              value={form.headline}
              onChange={(event) =>
                onFormChange({ ...form, headline: event.target.value })
              }
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium text-muted-foreground">Timezone</span>
            <input
              className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
              value={timezone}
              onChange={(event) => onTimezoneChange(event.target.value)}
            />
          </label>
        </div>

        <label className="grid gap-1.5 text-sm">
          <span className="font-medium text-muted-foreground">Summary notes</span>
          <textarea
            className="min-h-24 rounded-lg border border-border bg-white/5 p-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50 resize-none"
            value={form.summaryNotes}
            onChange={(event) =>
              onFormChange({ ...form, summaryNotes: event.target.value })
            }
          />
        </label>
      </div>

      {/* Skills & search */}
      <div className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 grid gap-5">
        <h2 className="font-display text-base font-semibold">Skills & Search</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <ListField
            label="Skills"
            value={form.skills}
            onChange={(skills) => onFormChange({ ...form, skills })}
          />
          <ListField
            label="Search queries"
            value={form.searchQueries}
            onChange={(searchQueries) => onFormChange({ ...form, searchQueries })}
          />
          <ListField
            label="Must have any"
            value={form.mustHaveAny}
            onChange={(mustHaveAny) => onFormChange({ ...form, mustHaveAny })}
          />
          <ListField
            label="Exclude terms"
            value={form.excludeTerms}
            onChange={(excludeTerms) => onFormChange({ ...form, excludeTerms })}
          />
          <ListField
            label="Exclude stacks"
            value={form.excludeStacks}
            onChange={(excludeStacks) => onFormChange({ ...form, excludeStacks })}
          />
          <div className="grid gap-4">
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium text-muted-foreground">Seniority</span>
              <select
                className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40"
                value={form.seniority}
                onChange={(event) =>
                  onFormChange({ ...form, seniority: event.target.value })
                }
              >
                <option value="mid">mid</option>
                <option value="senior">senior</option>
                <option value="lead">lead</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium text-muted-foreground">Max job age days</span>
              <input
                className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
                min={1}
                max={60}
                type="number"
                value={form.maxAgeDays}
                onChange={(event) =>
                  onFormChange({ ...form, maxAgeDays: Number(event.target.value) })
                }
              />
            </label>
          </div>
        </div>
      </div>

      {/* Preferences */}
      <div className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 grid gap-5">
        <h2 className="font-display text-base font-semibold">Preferences</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <CheckboxGroup
            title="Work style"
            values={[
              ['remote', 'Remote', form.workStyle.remote],
              ['hybridEgypt', 'Hybrid Egypt', form.workStyle.hybridEgypt],
              ['onsite', 'On-site', form.workStyle.onsite],
              ['relocation', 'Relocation', form.workStyle.relocation],
            ]}
            onChange={(key, enabled) =>
              onFormChange({
                ...form,
                workStyle: { ...form.workStyle, [key]: enabled },
              })
            }
          />
          <CheckboxGroup
            title="Markets"
            values={[
              ['remoteIntl', 'Remote international', form.markets.remoteIntl],
              ['gulf', 'Gulf', form.markets.gulf],
              ['egypt', 'Egypt', form.markets.egypt],
            ]}
            onChange={(key, enabled) =>
              onFormChange({
                ...form,
                markets: { ...form.markets, [key]: enabled },
              })
            }
          />
        </div>
      </div>
    </section>
  )
}

function ListField({
  label,
  onChange,
  value,
}: {
  label: string
  onChange: (value: string[]) => void
  value: string[]
}) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium text-muted-foreground">{label}</span>
      <textarea
        className="min-h-28 rounded-lg border border-border bg-white/5 p-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50 resize-none"
        value={value.join('\n')}
        onChange={(event) => onChange(linesToList(event.target.value))}
      />
    </label>
  )
}

function CheckboxGroup({
  onChange,
  title,
  values,
}: {
  onChange: (key: string, enabled: boolean) => void
  title: string
  values: Array<[string, string, boolean]>
}) {
  return (
    <fieldset className="rounded-lg border border-border/40 bg-muted/20 p-4 grid gap-3">
      <legend className="px-2 text-sm font-medium text-muted-foreground">
        {title}
      </legend>
      {values.map(([key, label, checked]) => (
        <label
          className="flex items-center gap-3 text-sm font-medium text-foreground cursor-pointer"
          key={key}
        >
          <input
            className="h-4 w-4 rounded border-border accent-primary"
            type="checkbox"
            checked={checked}
            onChange={(event) => onChange(key, event.target.checked)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  )
}

function linesToList(value: string) {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean)
}
