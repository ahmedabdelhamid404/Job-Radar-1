import { describe, expect, it } from 'vitest'
import {
  enrich,
  passesWorkstyle,
  relevant,
  relevantPost,
  type RawJob,
  type UserDocument,
} from './scoring'

function job(overrides: Partial<RawJob>): RawJob {
  return {
    id: 'x',
    title: '',
    company: '',
    location: '',
    url: '',
    description: '',
    source: 'test',
    remote: '',
    tags: [],
    posted: null,
    ...overrides,
  }
}

const reactUser: UserDocument = {
  profile: {
    skills: ['React', 'TypeScript'],
    searchQueries: ['react developer'],
    mustHaveAny: [],
    excludeTerms: ['intern'],
    excludeStacks: ['backend'],
    seniority: 'senior',
    workStyle: { remote: true, hybrid: true, onsite: false },
    targetCountries: ['Egypt'],
    maxAgeDays: 7,
  },
}

describe('relevant', () => {
  it('accepts jobs matching searchQueries terms when mustHaveAny is empty', () => {
    expect(relevant(job({ title: 'Senior React Developer' }), reactUser)).toBe(true)
  })

  it('rejects jobs without any profile term — no angular fallback', () => {
    expect(relevant(job({ title: 'Senior Angular Developer', description: 'angular' }), reactUser)).toBe(false)
  })

  it('drops excluded terms and stacks from the title', () => {
    expect(relevant(job({ title: 'React Intern' }), reactUser)).toBe(false)
    expect(relevant(job({ title: 'Backend Developer (React)' }), reactUser)).toBe(false)
  })

  it('accepts everything when the profile has no terms at all', () => {
    const emptyUser: UserDocument = { profile: { searchQueries: [], mustHaveAny: [] } }
    expect(relevant(job({ title: 'Anything Analyst' }), emptyUser)).toBe(true)
  })
})

describe('enrich scoring', () => {
  it('scores a react-title job high for a react profile — no angular bias', () => {
    const reactJob = enrich(
      job({ title: 'Senior React Developer', description: 'react and typescript' }),
      reactUser,
    )
    const reactBodyJob = enrich(
      job({ title: 'Senior Web Developer', description: 'we use react daily' }),
      reactUser,
    )
    expect(reactJob.score).toBeGreaterThan(reactBodyJob.score)
    expect(reactJob.scoreBreakdown.primaryTitleBonus).toBe(25)
    expect(reactJob.scoreBreakdown.cleanTitleBonus).toBe(20)
    expect(reactBodyJob.scoreBreakdown.primaryBodyBonus).toBe(10)
  })

  it('matches seniority and penalizes only the opposite end', () => {
    const senior = enrich(job({ title: 'Senior React Developer' }), reactUser)
    expect(senior.scoreBreakdown.seniorityBonus).toBe(15)

    const junior = enrich(job({ title: 'Junior React Developer' }), reactUser)
    expect(junior.scoreBreakdown.seniorityPenalty).toBe(-20)

    const juniorUser: UserDocument = {
      profile: { ...reactUser.profile, seniority: 'junior' },
    }
    const juniorForJunior = enrich(job({ title: 'Junior React Developer' }), juniorUser)
    expect(juniorForJunior.scoreBreakdown.seniorityBonus).toBe(15)
    expect(juniorForJunior.scoreBreakdown.seniorityPenalty).toBe(0)
  })
})

describe('passesWorkstyle', () => {
  it('accepts remote jobs when remote is on', () => {
    expect(passesWorkstyle(job({ title: 'React Dev', remote: true }), reactUser)).toBe(true)
  })

  it('accepts hybrid jobs only inside target countries', () => {
    expect(
      passesWorkstyle(job({ location: 'Cairo, Egypt', description: 'hybrid' }), reactUser),
    ).toBe(true)
    expect(
      passesWorkstyle(job({ location: 'Berlin, Germany', description: 'hybrid' }), reactUser),
    ).toBe(false)
  })

  it('matches plain country names for non-Gulf targets', () => {
    const usUser: UserDocument = {
      profile: { ...reactUser.profile, targetCountries: ['USA'] },
    }
    expect(
      passesWorkstyle(job({ location: 'Austin, United States', description: 'hybrid' }), usUser),
    ).toBe(true)
  })

  it('rejects onsite jobs when onsite is off', () => {
    expect(passesWorkstyle(job({ location: 'Cairo, Egypt' }), reactUser)).toBe(false)
  })
})

describe('relevantPost', () => {
  const queries = ['react developer']

  it('keeps hiring posts naming a profile term', () => {
    const post = job({
      title: 'We are hiring!',
      description: 'We are hiring a React developer to join our team in Cairo. Send your CV.',
    })
    expect(relevantPost(post, queries)).toBe(true)
  })

  it('drops job-seeker noise and off-profile posts', () => {
    const seeker = job({
      title: 'Open to work',
      description: 'I am a react developer open to work, any leads appreciated',
    })
    expect(relevantPost(seeker, queries)).toBe(false)

    const offProfile = job({
      title: 'Hiring',
      description: 'We are hiring a plumber for our Cairo branch',
    })
    expect(relevantPost(offProfile, queries)).toBe(false)
  })
})
