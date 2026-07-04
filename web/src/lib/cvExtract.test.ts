import { describe, expect, it } from 'vitest'
import { extractProfileFromCv, mergeExtraction } from './cvExtract'
import type { ProfileSettings } from './queries'

const ANGULAR_CV = `Ahmed Abdelhamid
Senior Front-End Engineer
Cairo, Egypt | ahmed@example.com

Experience
Senior Angular Developer — Intcore (2019 - present)
Built SPAs with Angular, TypeScript, RxJS, NgRx, SCSS and Tailwind.
Integrated REST APIs, worked with Git and CI/CD pipelines.`

const REACT_CV = `Sara Ali
React Developer
Dubai, UAE

Skills: React, Next.js, JavaScript, Redux, Tailwind, Node.js
5 years of experience building responsive web apps with React and Next.js.`

const ACCOUNTANT_CV = `Mohamed Hassan
Senior Accountant
Riyadh, Saudi Arabia

Professional Experience
Senior Accountant — Alpha Trading (2018 - present)
Own the General Ledger, Accounts Payable and Accounts Receivable cycles.
Monthly reconciliation, IFRS financial reporting, budgeting and forecasting.
Daily work in QuickBooks, SAP ERP and advanced Excel.`

describe('extractProfileFromCv', () => {
  it('extracts an Angular developer profile', () => {
    const result = extractProfileFromCv(ANGULAR_CV)
    expect(result.skills).toEqual(
      expect.arrayContaining(['Angular', 'TypeScript', 'RxJS', 'NgRx', 'SCSS', 'Tailwind']),
    )
    expect(result.seniority).toBe('senior')
    expect(result.targetCountries).toEqual(['Egypt'])
    expect(result.headline.toLowerCase()).toContain('engineer')
    expect(result.searchQueries.join(' ').toLowerCase()).toContain('angular developer')
  })

  it('extracts a React developer profile with no Angular bias', () => {
    const result = extractProfileFromCv(REACT_CV)
    expect(result.skills).toEqual(
      expect.arrayContaining(['React', 'Next.js', 'Redux', 'Node.js']),
    )
    expect(result.skills).not.toContain('Angular')
    expect(result.seniority).toBe('mid')
    expect(result.targetCountries).toEqual(['UAE'])
    expect(result.searchQueries[0].toLowerCase()).toContain('react developer')
  })

  it('extracts an accountant profile — non-software CVs work', () => {
    const result = extractProfileFromCv(ACCOUNTANT_CV)
    expect(result.skills).toEqual(
      expect.arrayContaining([
        'General Ledger',
        'Accounts Payable',
        'Accounts Receivable',
        'Reconciliation',
        'IFRS',
        'Budgeting',
        'Forecasting',
        'QuickBooks',
        'SAP',
        'Excel',
      ]),
    )
    expect(result.seniority).toBe('senior')
    expect(result.targetCountries).toEqual(['Saudi Arabia'])
    expect(result.searchQueries.join(' ').toLowerCase()).toContain('accountant')
    expect(result.skills).not.toContain('Angular')
  })
})

describe('mergeExtraction', () => {
  const profile: ProfileSettings = {
    headline: 'Old headline',
    summaryNotes: 'keep me',
    skills: ['Angular'],
    seniority: 'mid',
    mustHaveAny: ['angular'],
    excludeTerms: ['intern'],
    excludeStacks: [],
    workStyle: { remote: true, hybrid: true, onsite: false },
    targetCountries: ['Egypt'],
    searchQueries: ['angular developer'],
    maxAgeDays: 7,
  }

  it('detected values lead, existing values survive', () => {
    const merged = mergeExtraction(profile, {
      headline: 'React Developer',
      skills: ['React', 'Angular'],
      seniority: 'senior',
      searchQueries: ['react developer'],
      targetCountries: ['UAE'],
    })
    expect(merged.headline).toBe('React Developer')
    expect(merged.seniority).toBe('senior')
    expect(merged.skills).toEqual(['React', 'Angular'])
    expect(merged.searchQueries).toEqual(['react developer', 'angular developer'])
    expect(merged.targetCountries).toEqual(['UAE'])
    expect(merged.summaryNotes).toBe('keep me')
    expect(merged.excludeTerms).toEqual(['intern'])
  })

  it('keeps existing values when nothing was detected', () => {
    const merged = mergeExtraction(profile, {
      headline: '',
      skills: [],
      seniority: '',
      searchQueries: [],
      targetCountries: [],
    })
    expect(merged.headline).toBe('Old headline')
    expect(merged.seniority).toBe('mid')
    expect(merged.targetCountries).toEqual(['Egypt'])
  })
})
