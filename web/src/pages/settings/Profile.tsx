import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Loader2, Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { defaultProfile } from '../../auth/profile'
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
    <main className="min-h-screen bg-slate-50 px-6 py-8 text-slate-950">
      <section className="mx-auto max-w-5xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-sm font-semibold text-teal-700">Profile</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-normal">
              Search profile
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Tune the job matching profile used for scans and AI help.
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

        <ProfileForm
          form={form}
          timezone={timezone}
          onFormChange={setForm}
          onTimezoneChange={setTimezone}
        />

        <div className="mt-5 flex flex-wrap items-center gap-3">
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
            Save profile
          </button>
          {saveMutation.isSuccess ? (
            <p className="text-sm font-semibold text-teal-700">Profile saved.</p>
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
    <section className="grid gap-5 border border-slate-200 bg-white p-5">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          Headline
          <input
            className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
            value={form.headline}
            onChange={(event) =>
              onFormChange({ ...form, headline: event.target.value })
            }
          />
        </label>
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          Timezone
          <input
            className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
            value={timezone}
            onChange={(event) => onTimezoneChange(event.target.value)}
          />
        </label>
      </div>

      <label className="grid gap-1 text-sm font-semibold text-slate-700">
        Summary notes
        <textarea
          className="min-h-24 rounded border border-slate-300 p-3 text-sm font-normal text-slate-950"
          value={form.summaryNotes}
          onChange={(event) =>
            onFormChange({ ...form, summaryNotes: event.target.value })
          }
        />
      </label>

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
          <label className="grid gap-1 text-sm font-semibold text-slate-700">
            Seniority
            <select
              className="h-10 rounded border border-slate-300 bg-white px-3 text-sm font-normal text-slate-950"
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
          <label className="grid gap-1 text-sm font-semibold text-slate-700">
            Max job age days
            <input
              className="h-10 rounded border border-slate-300 px-3 text-sm font-normal text-slate-950"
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
    <label className="grid gap-1 text-sm font-semibold text-slate-700">
      {label}
      <textarea
        className="min-h-28 rounded border border-slate-300 p-3 text-sm font-normal text-slate-950"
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
    <fieldset className="grid gap-3 rounded border border-slate-200 bg-slate-50 p-3">
      <legend className="px-1 text-sm font-semibold text-slate-700">
        {title}
      </legend>
      {values.map(([key, label, checked]) => (
        <label
          className="flex min-h-10 items-center gap-3 text-sm font-semibold text-slate-700"
          key={key}
        >
          <input
            className="h-5 w-5 accent-teal-700"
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
