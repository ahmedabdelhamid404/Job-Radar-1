import type { Job } from './queries'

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
  profile?: {
    skills?: string[]
    mustHaveAny?: string[]
    excludeTerms?: string[]
    excludeStacks?: string[]
    searchQueries?: string[]
    maxAgeDays?: number
    workStyle?: {
      remote?: boolean
      hybridEgypt?: boolean
      onsite?: boolean
      relocation?: boolean
    }
  }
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
const FE = ['frontend', 'front-end', 'front end']
const OTHER_STACK = [
  'react',
  'vue',
  'svelte',
  'node',
  'nodejs',
  'node.js',
  'next.js',
  'nextjs',
  'nuxt',
  'python',
  'php',
  'ruby',
  'golang',
  'django',
  'rails',
  '.net',
  'java',
]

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
  const title = job.title.toLowerCase()
  const tags = job.tags.join(' ').toLowerCase()
  const description = job.description.toLowerCase()
  const profile = user.profile ?? {}

  if ((profile.excludeTerms ?? []).some((term) => title.includes(term))) {
    return false
  }
  if (isBackendPrimary(title, user)) {
    return false
  }

  const mustHave = profile.mustHaveAny?.length ? profile.mustHaveAny : ['angular']
  if (mustHave.some((term) => title.includes(term) || tags.includes(term))) {
    return true
  }
  return (
    mustHave.some((term) => description.includes(term)) &&
    FE.some((word) => title.includes(word))
  )
}

export function fresh(job: RawJob, user: UserDocument) {
  if (!job.posted) {
    return true
  }
  const maxAgeDays = Number(user.profile?.maxAgeDays ?? 7)
  return job.posted >= Date.now() / 1000 - maxAgeDays * 86400
}

export function passesWorkstyle(job: RawJob, user: UserDocument) {
  const workStyle = user.profile?.workStyle ?? {}
  if (isRemote(job) && workStyle.remote) {
    return true
  }
  return Boolean(isHybrid(job) && workStyle.hybridEgypt && region(job) === 'egypt')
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
  const text = textOf(job)
  const title = job.title.toLowerCase()
  let total = 0
  const matched: string[] = []
  const scoreBreakdown = {
    skillHits: matched,
    skillPoints: 0,
    angularTitleBonus: 0,
    angularBodyBonus: 0,
    cleanAngularTitleBonus: 0,
    frontendTitleBonus: 0,
    seniorityBonus: 0,
    juniorPenalty: 0,
    remoteBonus: 0,
  }

  for (const skill of user.profile?.skills ?? []) {
    if (text.includes(skill.toLowerCase())) {
      matched.push(skill)
      total += 6
      scoreBreakdown.skillPoints += 6
    }
  }

  if (title.includes('angular')) {
    total += 25
    scoreBreakdown.angularTitleBonus = 25
  } else if (text.includes('angular')) {
    total += 10
    scoreBreakdown.angularBodyBonus = 10
  }

  if (title.includes('angular') && !OTHER_STACK.some((stack) => title.includes(stack))) {
    total += 20
    scoreBreakdown.cleanAngularTitleBonus = 20
  }
  if (FE.some((word) => title.includes(word))) {
    total += 12
    scoreBreakdown.frontendTitleBonus = 12
  }
  if (SENIOR.some((word) => title.includes(word))) {
    total += 15
    scoreBreakdown.seniorityBonus = 15
  } else if (title.includes('mid')) {
    total += 5
    scoreBreakdown.seniorityBonus = 5
  }
  if (JUNIOR.some((word) => title.includes(word))) {
    total -= 20
    scoreBreakdown.juniorPenalty = -20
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

function isBackendPrimary(title: string, user: UserDocument) {
  if ((user.profile?.excludeStacks ?? []).some((stack) => title.includes(stack))) {
    return true
  }
  return /\bjava\b/i.test(title)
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
  const top = matched.length ? matched.slice(0, 5).join(', ') : 'your Angular / front-end stack'
  return `Matches ${top}. Recommended CV: ${cv}.`
}
