import { normalizeProfile } from '../auth/profile'
import type { Job, ProfileSettings } from './queries'

export type RawJob = {
  id: string
  title: string
  company: string
  location: string
  url: string
  description: string
  source: string
  remote: boolean | string
  tags: string[]
  posted: number | null
}

export type UserDocument = {
  profile?: Record<string, unknown>
}

const GULF = [
  'uae',
  'u.a.e',
  'united arab',
  'dubai',
  'abu dhabi',
  'saudi',
  'ksa',
  'riyadh',
  'jeddah',
  'qatar',
  'doha',
  'kuwait',
  'bahrain',
  'oman',
  'gulf',
  'gcc',
]
const EGYPT = ['egypt', 'cairo', 'giza', 'alexandria', 'obour', 'october']
const REMOTE_WORDS = [
  'remote',
  'work from home',
  'wfh',
  'anywhere',
  'worldwide',
  'distributed',
]
const SENIOR = ['senior', 'lead', 'principal', 'staff', 'sr.']
const JUNIOR = ['junior', 'intern', 'trainee', 'graduate', 'apprentice']

const COUNTRY_KEYWORDS: Record<string, string[]> = {
  egypt: EGYPT,
  'saudi arabia': ['saudi', 'ksa', 'riyadh', 'jeddah', 'dammam'],
  saudi: ['saudi', 'ksa', 'riyadh', 'jeddah', 'dammam'],
  ksa: ['saudi', 'ksa', 'riyadh', 'jeddah', 'dammam'],
  uae: ['uae', 'u.a.e', 'united arab', 'dubai', 'abu dhabi', 'sharjah'],
  'united arab emirates': ['uae', 'u.a.e', 'united arab', 'dubai', 'abu dhabi', 'sharjah'],
  qatar: ['qatar', 'doha'],
  kuwait: ['kuwait'],
  bahrain: ['bahrain', 'manama'],
  oman: ['oman', 'muscat'],
  usa: ['united states', 'usa', 'u.s.'],
  'united states': ['united states', 'usa', 'u.s.'],
  uk: ['united kingdom', 'uk', 'london', 'england'],
  'united kingdom': ['united kingdom', 'uk', 'london', 'england'],
  germany: ['germany', 'berlin', 'munich'],
  canada: ['canada', 'toronto', 'vancouver'],
}

const GENERIC_QUERY_WORDS = new Set([
  'senior',
  'junior',
  'lead',
  'staff',
  'principal',
  'mid',
  'remote',
  'developer',
  'engineer',
  'specialist',
  'job',
  'jobs',
  'the',
  'and',
  'for',
  'with',
])

// significant words from search queries, e.g. 'angular developer' -> ['angular']
export function queryTerms(queries: string[]) {
  const terms = new Set<string>()
  for (const query of queries) {
    for (const word of query.toLowerCase().split(/[^a-z0-9#+.؀-ۿ-]+/)) {
      if (word.length >= 3 && !GENERIC_QUERY_WORDS.has(word)) {
        terms.add(word)
      }
    }
  }
  return [...terms]
}

function queryWords(queries: string[]) {
  const words = new Set<string>()
  for (const query of queries) {
    for (const word of query.toLowerCase().split(/[^a-z0-9#+.؀-ۿ-]+/)) {
      if (word.length >= 3) {
        words.add(word)
      }
    }
  }
  return [...words]
}

// mustHaveAny -> searchQueries terms -> accept-all (score sorts)
function mustHaveTerms(profile: ProfileSettings) {
  if (profile.mustHaveAny.length) {
    return profile.mustHaveAny.map((term) => term.toLowerCase())
  }
  return queryTerms(profile.searchQueries)
}

const HIRING_WORDS = [
  'hiring',
  "we're looking",
  'we are looking',
  'looking for',
  'looking to hire',
  'vacancy',
  'vacancies',
  'open position',
  'open role',
  'job opening',
  'job opportunity',
  'join our team',
  'apply now',
  'send your cv',
  'send cv',
  'send your resume',
  'وظيفة',
  'وظائف',
  'مطلوب',
  'فرصة عمل',
  'نبحث عن',
  'نوظف',
]

const SEEKER_NOISE = [
  'open to work',
  'any leads',
  'looking for a new opportunity',
  'seeking a new opportunity',
  'how to stand out',
  'resume tips',
  'linkedin tips',
  'career coaching',
  'i help candidates',
  'i help engineers',
  'land your dream',
]

// light port of the legacy relevant_post: hiring intent + a profile term, minus job-seeker noise
export function relevantPost(job: RawJob, queries: string[]) {
  const lower = `${job.title} ${job.description}`.toLowerCase()
  if (!HIRING_WORDS.some((word) => lower.includes(word))) {
    return false
  }
  if (SEEKER_NOISE.some((word) => lower.includes(word))) {
    return false
  }
  const terms = queryTerms(queries)
  const needles = terms.length ? terms : queries.map((query) => query.toLowerCase())
  return needles.some((needle) => lower.includes(needle))
}

export function relevant(job: RawJob, user: UserDocument) {
  const profile = normalizeProfile(user.profile)
  const title = job.title.toLowerCase()
  const tags = job.tags.join(' ').toLowerCase()
  const description = job.description.toLowerCase()

  if (profile.excludeTerms.some((term) => title.includes(term.toLowerCase()))) {
    return false
  }
  if (profile.excludeStacks.some((stack) => title.includes(stack.toLowerCase()))) {
    return false
  }

  const mustHave = mustHaveTerms(profile)
  if (mustHave.length === 0) {
    return true
  }
  return mustHave.some(
    (term) => title.includes(term) || tags.includes(term) || description.includes(term),
  )
}

export function fresh(job: RawJob, user: UserDocument) {
  if (!job.posted) {
    return true
  }
  const maxAgeDays = normalizeProfile(user.profile).maxAgeDays
  return job.posted >= Date.now() / 1000 - maxAgeDays * 86400
}

export function passesWorkstyle(job: RawJob, user: UserDocument) {
  const { workStyle, targetCountries } = normalizeProfile(user.profile)
  if (isRemote(job) && workStyle.remote) {
    return true
  }
  const inTarget = locationMatchesTargets(job.location, targetCountries)
  if (isHybrid(job) && workStyle.hybrid && inTarget) {
    return true
  }
  return Boolean(workStyle.onsite && inTarget)
}

function locationMatchesTargets(location: string, targets: string[]) {
  const loc = location.toLowerCase().trim()
  if (!loc) {
    return false
  }
  return targets.some((target) => {
    const key = target.trim().toLowerCase()
    const keywords = COUNTRY_KEYWORDS[key] ?? [key]
    return keywords.some((word) => loc.includes(word))
  })
}

export function enrich(job: RawJob, user: UserDocument): Omit<Job, 'id'> & {
  id: string
} {
  const { matched, score, scoreBreakdown } = scoreJob(job, user)
  const cv = pickCv(job)
  return {
    ...job,
    score,
    scoreBreakdown,
    cv,
    matched,
    market: marketOf(job),
    remote: remoteLabel(job),
    pitch: pitch(matched, cv),
    status: 'new',
    ai: {
      coverLetter: null,
      interviewPrep: null,
      lastChatAt: null,
    },
  }
}

function scoreJob(job: RawJob, user: UserDocument) {
  const profile = normalizeProfile(user.profile)
  const text = textOf(job)
  const title = job.title.toLowerCase()
  let total = 0
  const matched: string[] = []
  const scoreBreakdown = {
    skillHits: matched,
    skillPoints: 0,
    primaryTitleBonus: 0,
    primaryBodyBonus: 0,
    cleanTitleBonus: 0,
    queryTitleBonus: 0,
    seniorityBonus: 0,
    seniorityPenalty: 0,
    remoteBonus: 0,
  }

  for (const skill of profile.skills) {
    if (text.includes(skill.toLowerCase())) {
      matched.push(skill)
      total += 6
      scoreBreakdown.skillPoints += 6
    }
  }

  const primary = mustHaveTerms(profile)
  const primaryInTitle = primary.some((term) => title.includes(term))
  if (primaryInTitle) {
    total += 25
    scoreBreakdown.primaryTitleBonus = 25
  } else if (primary.some((term) => text.includes(term))) {
    total += 10
    scoreBreakdown.primaryBodyBonus = 10
  }

  if (
    primaryInTitle &&
    !profile.excludeStacks.some((stack) => title.includes(stack.toLowerCase()))
  ) {
    total += 20
    scoreBreakdown.cleanTitleBonus = 20
  }

  if (queryWords(profile.searchQueries).some((word) => title.includes(word))) {
    total += 12
    scoreBreakdown.queryTitleBonus = 12
  }

  const titleLevel = titleSeniority(title)
  const userLevel = seniorityLevel(profile.seniority)
  if (titleLevel && userLevel) {
    if (titleLevel === userLevel) {
      total += 15
      scoreBreakdown.seniorityBonus = 15
    } else if (titleLevel === 'mid' || userLevel === 'mid') {
      total += 5
      scoreBreakdown.seniorityBonus = 5
    } else {
      // opposite ends only: junior title for a senior user (and vice versa)
      total -= 20
      scoreBreakdown.seniorityPenalty = -20
    }
  }

  if (isRemote(job)) {
    total += 8
    scoreBreakdown.remoteBonus = 8
  }

  return {
    matched,
    score: Math.max(0, Math.min(100, total)),
    scoreBreakdown,
  }
}

function titleSeniority(title: string) {
  if (JUNIOR.some((word) => title.includes(word))) {
    return 'junior'
  }
  if (SENIOR.some((word) => title.includes(word))) {
    return 'senior'
  }
  if (title.includes('mid')) {
    return 'mid'
  }
  return null
}

function seniorityLevel(seniority: string) {
  const value = seniority.toLowerCase()
  if (['senior', 'lead', 'principal', 'staff'].includes(value)) {
    return 'senior'
  }
  if (value === 'junior') {
    return 'junior'
  }
  if (value === 'mid') {
    return 'mid'
  }
  return null
}

function textOf(job: RawJob) {
  return `${job.title} ${job.location} ${job.tags.join(' ')} ${job.description}`.toLowerCase()
}

function isRemote(job: RawJob) {
  return job.remote === true || REMOTE_WORDS.some((word) => textOf(job).includes(word))
}

function isHybrid(job: RawJob) {
  return textOf(job).includes('hybrid')
}

function region(job: RawJob) {
  const location = job.location.toLowerCase()
  if (GULF.some((word) => location.includes(word))) {
    return 'gulf'
  }
  if (EGYPT.some((word) => location.includes(word))) {
    return 'egypt'
  }
  return null
}

function pickCv(job: RawJob) {
  const area = region(job)
  if (area === 'gulf') {
    return 'Gulf'
  }
  if (area === 'egypt') {
    return 'Egypt'
  }
  return 'International'
}

function marketOf(job: RawJob) {
  return region(job) ?? 'remote/intl'
}

function remoteLabel(job: RawJob) {
  if (isRemote(job)) {
    return 'remote'
  }
  if (isHybrid(job)) {
    return 'hybrid'
  }
  return ''
}

function pitch(matched: string[], cv: string) {
  const top = matched.length ? matched.slice(0, 5).join(', ') : 'your profile'
  return `Matches ${top}. Recommended CV: ${cv}.`
}
