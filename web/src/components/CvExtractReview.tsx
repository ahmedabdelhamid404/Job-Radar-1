import { Check, Loader2 } from 'lucide-react'
import type { CvExtraction } from '../lib/cvExtract'

export function CvExtractReview({
  applying,
  extraction,
  method,
  onApply,
  onChange,
}: {
  applying: boolean
  extraction: CvExtraction
  method: 'ai' | 'deterministic'
  onApply: () => void
  onChange: (extraction: CvExtraction) => void
}) {
  return (
    <section className="rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 grid gap-5 animate-fade-in-up">
      <div>
        <h2 className="font-display text-base font-semibold">
          Detected from your CV
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {method === 'ai'
            ? 'Extracted with your AI provider.'
            : 'Extracted with the built-in parser.'}{' '}
          Review, edit, then apply — the next scan searches whatever your profile says.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-1.5 text-sm">
          <span className="font-medium text-muted-foreground">Headline</span>
          <input
            className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50"
            value={extraction.headline}
            onChange={(event) =>
              onChange({ ...extraction, headline: event.target.value })
            }
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span className="font-medium text-muted-foreground">Seniority</span>
          <select
            className="h-10 rounded-lg border border-border bg-white/5 px-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40"
            value={extraction.seniority}
            onChange={(event) =>
              onChange({ ...extraction, seniority: event.target.value })
            }
          >
            <option value="">not detected</option>
            <option value="junior">junior</option>
            <option value="mid">mid</option>
            <option value="senior">senior</option>
            <option value="lead">lead</option>
          </select>
        </label>
        <ReviewList
          label="Search queries"
          value={extraction.searchQueries}
          onChange={(searchQueries) => onChange({ ...extraction, searchQueries })}
        />
        <ReviewList
          label="Target countries"
          value={extraction.targetCountries}
          onChange={(targetCountries) => onChange({ ...extraction, targetCountries })}
        />
        <ReviewList
          label="Skills"
          value={extraction.skills}
          onChange={(skills) => onChange({ ...extraction, skills })}
        />
      </div>

      <div>
        <button
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-glow transition-all duration-200 hover:bg-primary/90 hover:shadow-glow-lg active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
          type="button"
          disabled={applying}
          onClick={onApply}
        >
          {applying ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4" aria-hidden="true" />
          )}
          Apply to profile
        </button>
      </div>
    </section>
  )
}

function ReviewList({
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
        className="min-h-24 rounded-lg border border-border bg-white/5 p-3 text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary/50 resize-none"
        value={value.join('\n')}
        onChange={(event) =>
          onChange(
            event.target.value
              .split(/\r?\n|,/)
              .map((item) => item.trim())
              .filter(Boolean),
          )
        }
      />
    </label>
  )
}
