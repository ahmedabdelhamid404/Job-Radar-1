import { describe, expect, it } from 'vitest'
import { buildActorRuns, countryCode, searchQueriesOf } from './actorInputs'
import type { ProfileSettings } from './queries'

function profileWith(overrides: Partial<ProfileSettings> = {}): ProfileSettings {
  return {
    headline: '',
    summaryNotes: '',
    skills: [],
    seniority: 'senior',
    mustHaveAny: [],
    excludeTerms: [],
    excludeStacks: [],
    workStyle: { remote: true, hybrid: true, onsite: false },
    targetCountries: ['Egypt'],
    searchQueries: ['react developer'],
    maxAgeDays: 7,
    ...overrides,
  }
}

describe('searchQueriesOf', () => {
  it('uses profile searchQueries first', () => {
    expect(searchQueriesOf(profileWith())).toEqual(['react developer'])
  })

  it('falls back to headline and top skills', () => {
    const profile = profileWith({
      searchQueries: [],
      headline: 'Senior Accountant | CPA',
      skills: ['IFRS', 'QuickBooks', 'Excel'],
    })
    expect(searchQueriesOf(profile)).toEqual(['Senior Accountant', 'IFRS', 'QuickBooks'])
  })

  it('throws a friendly error when the profile is empty', () => {
    const profile = profileWith({ searchQueries: [], headline: '', skills: [] })
    expect(() => searchQueriesOf(profile)).toThrow(/upload your CV/i)
  })
})

describe('countryCode', () => {
  it('maps common countries', () => {
    expect(countryCode('Egypt')).toBe('eg')
    expect(countryCode('saudi arabia')).toBe('sa')
    expect(countryCode('KSA')).toBe('sa')
    expect(countryCode('USA')).toBe('us')
    expect(countryCode('United Kingdom')).toBe('gb')
  })

  it('returns null for unknown countries', () => {
    expect(countryCode('Atlantis')).toBeNull()
  })
})

describe('buildActorRuns', () => {
  it('profile always overrides static source input', () => {
    const runs = buildActorRuns(
      'indeed',
      'borderline/indeed-scraper',
      { keyword: 'angular', location: 'Egypt', country: 'de', rows: 30 },
      profileWith(),
    )
    expect(runs).toHaveLength(1)
    expect(runs[0].query).toBe('react developer')
    expect(runs[0].country).toBe('eg')
    expect(runs[0].maxRows).toBe(30)
    expect(runs[0]).not.toHaveProperty('keyword')
    expect(runs[0]).not.toHaveProperty('location')
  })

  it('omits indeed country for unmapped targets', () => {
    const runs = buildActorRuns(
      'indeed',
      'borderline/indeed-scraper',
      undefined,
      profileWith({ targetCountries: ['Atlantis'] }),
    )
    expect(runs[0]).not.toHaveProperty('country')
  })

  it('caps combos at 3 runs, first-listed winning', () => {
    const runs = buildActorRuns(
      'indeed',
      'borderline/indeed-scraper',
      undefined,
      profileWith({
        searchQueries: ['a', 'b', 'c'],
        targetCountries: ['Egypt', 'UAE'],
      }),
    )
    expect(runs).toHaveLength(3)
    expect(runs.map((run) => [run.query, run.country])).toEqual([
      ['a', 'eg'],
      ['a', 'ae'],
      ['b', 'eg'],
    ])
  })

  it('skips wuzzuf when Egypt is not targeted', () => {
    expect(() =>
      buildActorRuns(
        'wuzzuf',
        'blackfalcondata/wuzzuf-scraper',
        undefined,
        profileWith({ targetCountries: ['USA'] }),
      ),
    ).toThrow(/Egypt-only/)
  })

  it('uses startUrl mode for the shahidirfan wuzzuf actor', () => {
    const runs = buildActorRuns(
      'wuzzuf',
      'shahidirfan/Wuzzuf-Jobs-Scraper',
      undefined,
      profileWith(),
    )
    expect(runs).toHaveLength(1)
    expect(runs[0].startUrl).toBe(
      'https://wuzzuf.net/search/jobs/?q=react%20developer',
    )
    expect(runs[0].results_wanted).toBe(50)
  })

  it('builds one linkedin run with search urls and a count floor of 10', () => {
    const runs = buildActorRuns(
      'linkedin',
      'curious_coder/linkedin-jobs-scraper',
      { rows: 5 },
      profileWith({ searchQueries: ['react developer'], targetCountries: ['USA'] }),
    )
    expect(runs).toHaveLength(1)
    expect(runs[0].count).toBe(10)
    expect(runs[0].urls).toEqual([
      'https://www.linkedin.com/jobs/search/?keywords=react%20developer&location=USA',
    ])
  })

  it('builds one linkedinPosts run with hiring-prefixed queries and a floor of 6', () => {
    const runs = buildActorRuns(
      'linkedinPosts',
      'harvestapi/linkedin-post-search',
      { rows: 2 },
      profileWith({ searchQueries: ['react developer', 'frontend engineer'] }),
    )
    expect(runs).toHaveLength(1)
    expect(runs[0].searchQueries).toEqual([
      'hiring react developer',
      'hiring frontend engineer',
    ])
    expect(runs[0].maxPosts).toBe(6)
    expect(runs[0].postedLimit).toBe('week')
  })

  it('gives bayt a maxResults floor of 12 and uppercased country', () => {
    const runs = buildActorRuns(
      'bayt',
      'blackfalcondata/bayt-scraper',
      { rows: 5 },
      profileWith(),
    )
    expect(runs[0].maxResults).toBe(12)
    expect(runs[0].country).toBe('EG')
    expect(runs[0].includeDetails).toBe(true)
  })
})
