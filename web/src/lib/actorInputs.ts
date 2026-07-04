import type { ProfileSettings } from './queries'

export const MAX_RUNS_PER_SOURCE = 3
const DEFAULT_ROWS = 50

// input keys the profile owns — stale static values must never reach the actors
const PROFILE_KEYS = [
  'keyword',
  'keywords',
  'query',
  'search',
  'searchQueries',
  'location',
  'country',
  'urls',
  'startUrl',
  'rows',
]

const COUNTRY_CODES: Record<string, string> = {
  egypt: 'eg',
  'saudi arabia': 'sa',
  saudi: 'sa',
  ksa: 'sa',
  uae: 'ae',
  'united arab emirates': 'ae',
  usa: 'us',
  us: 'us',
  'united states': 'us',
  'united states of america': 'us',
  uk: 'gb',
  'united kingdom': 'gb',
  germany: 'de',
  canada: 'ca',
  qatar: 'qa',
  kuwait: 'kw',
  bahrain: 'bh',
  oman: 'om',
  jordan: 'jo',
  france: 'fr',
  netherlands: 'nl',
  spain: 'es',
  italy: 'it',
  poland: 'pl',
  ireland: 'ie',
  australia: 'au',
  india: 'in',
}

export function countryCode(country: string) {
  return COUNTRY_CODES[country.trim().toLowerCase()] ?? null
}

export function searchQueriesOf(profile: ProfileSettings): string[] {
  if (profile.searchQueries.length) {
    return profile.searchQueries
  }
  const derived: string[] = []
  const headline = profile.headline.split(/[|/•,]/)[0]?.trim() ?? ''
  if (headline) {
    derived.push(headline)
  }
  derived.push(...profile.skills.slice(0, 2))
  if (derived.length === 0) {
    throw new Error(
      'Add job titles to your profile or upload your CV first — the scan searches whatever your profile says.',
    )
  }
  return derived
}

type Combo = { query: string; country: string }

function combosOf(profile: ProfileSettings): Combo[] {
  const queries = searchQueriesOf(profile)
  const countries = profile.targetCountries.length
    ? profile.targetCountries
    : ['Egypt']
  const combos: Combo[] = []
  for (const query of queries) {
    for (const country of countries) {
      if (combos.length >= MAX_RUNS_PER_SOURCE) {
        return combos
      }
      combos.push({ query, country })
    }
  }
  return combos
}

function tuning(input: Record<string, unknown> | undefined) {
  const extra = { ...(input ?? {}) }
  const rows = Number(extra.rows) || DEFAULT_ROWS
  for (const key of PROFILE_KEYS) {
    delete extra[key]
  }
  return { extra, rows }
}

function hasEgypt(profile: ProfileSettings) {
  return profile.targetCountries.some(
    (country) => country.trim().toLowerCase() === 'egypt',
  )
}

// returns 1-3 run inputs per source; profile-derived fields always win over source.input
export function buildActorRuns(
  sourceId: string,
  actorId: string,
  input: Record<string, unknown> | undefined,
  profile: ProfileSettings,
): Array<Record<string, unknown>> {
  const { extra, rows } = tuning(input)
  const combos = combosOf(profile)

  if (sourceId === 'linkedin') {
    const urls = combos.map(
      ({ query, country }) =>
        `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(query)}&location=${encodeURIComponent(country)}`,
    )
    // actor refuses runs asking for fewer than 10 records
    return [{ ...extra, urls, count: Math.max(rows, 10), scrapeCompany: false }]
  }

  if (sourceId === 'linkedinPosts') {
    const queries = [...new Set(combos.map(({ query }) => `hiring ${query}`))]
    // maxPosts floor 6 clears the actor's minimum charge
    return [
      {
        ...extra,
        searchQueries: queries,
        maxPosts: Math.max(rows, 6),
        postedLimit: 'week',
        sortBy: 'date',
      },
    ]
  }

  if (sourceId === 'indeed') {
    return combos.map(({ query, country }) => {
      const run: Record<string, unknown> = {
        ...extra,
        query,
        maxRows: rows,
        fromDays: '7',
        sort: 'date',
      }
      const code = countryCode(country)
      if (code) {
        run.country = code
      }
      return run
    })
  }

  if (sourceId === 'wuzzuf') {
    if (!hasEgypt(profile)) {
      throw new Error('Wuzzuf is Egypt-only — skipped for your target countries.')
    }
    const queries = [...new Set(combos.map(({ query }) => query))]
    if (actorId.toLowerCase().includes('shahidirfan')) {
      // this actor's keyword mode returns a no_results sentinel; startUrl mode works
      return queries.map((query) => ({
        ...extra,
        startUrl: `https://wuzzuf.net/search/jobs/?q=${encodeURIComponent(query)}`,
        results_wanted: rows,
        max_pages: 2,
      }))
    }
    return queries.map((query) => ({ ...extra, keyword: query, rows }))
  }

  if (sourceId === 'bayt') {
    return combos.map(({ query, country }) => ({
      ...extra,
      query,
      country: countryCode(country)?.toUpperCase() ?? 'INTERNATIONAL',
      // floor 12 clears the actor's $0.01 start fee (else the run auto-aborts)
      maxResults: Math.max(rows, 12),
      includeDetails: true,
    }))
  }

  return combos.map(({ query, country }) => ({
    ...extra,
    keyword: query,
    location: country,
    rows,
  }))
}
