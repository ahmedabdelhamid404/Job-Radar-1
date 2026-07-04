import { describe, expect, it } from 'vitest'
import { defaultProfile, normalizeProfile } from './profile'

describe('normalizeProfile', () => {
  it('returns neutral defaults for missing profiles', () => {
    const profile = normalizeProfile(undefined)
    expect(profile).toEqual(defaultProfile)
    expect(profile.skills).toEqual([])
    expect(profile.mustHaveAny).toEqual([])
    expect(profile.targetCountries).toEqual(['Egypt'])
  })

  it('upgrades legacy hybridEgypt docs in memory', () => {
    const profile = normalizeProfile({
      headline: 'Senior Angular / Front-end Engineer',
      workStyle: { remote: true, hybridEgypt: true, onsite: false, relocation: false },
    })
    expect(profile.workStyle).toEqual({ remote: true, hybrid: true, onsite: false })
    expect(profile.targetCountries).toEqual(['Egypt'])
  })

  it('keeps Egypt in targetCountries for legacy hybridEgypt users', () => {
    const profile = normalizeProfile({
      workStyle: { hybridEgypt: true },
      targetCountries: ['USA'],
    })
    expect(profile.targetCountries).toEqual(['USA', 'Egypt'])
  })

  it('respects an explicit legacy hybridEgypt=false', () => {
    const profile = normalizeProfile({
      workStyle: { remote: true, hybridEgypt: false },
    })
    expect(profile.workStyle.hybrid).toBe(false)
  })

  it('passes the new shape through untouched', () => {
    const profile = normalizeProfile({
      headline: 'React Developer',
      skills: ['React'],
      seniority: 'mid',
      workStyle: { remote: false, hybrid: false, onsite: true },
      targetCountries: ['UAE', 'Saudi Arabia'],
      searchQueries: ['react developer'],
      maxAgeDays: 14,
    })
    expect(profile.headline).toBe('React Developer')
    expect(profile.workStyle).toEqual({ remote: false, hybrid: false, onsite: true })
    expect(profile.targetCountries).toEqual(['UAE', 'Saudi Arabia'])
    expect(profile.maxAgeDays).toBe(14)
  })

  it('drops junk values instead of crashing', () => {
    const profile = normalizeProfile({
      skills: ['React', 42, null, '  '],
      maxAgeDays: 'nope',
      targetCountries: 'Egypt',
    })
    expect(profile.skills).toEqual(['React'])
    expect(profile.maxAgeDays).toBe(7)
    expect(profile.targetCountries).toEqual(['Egypt'])
  })
})
