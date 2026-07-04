import { defaultSources, normalizeProfile } from '../auth/profile'
import { buildActorRuns, searchQueriesOf } from './actorInputs'
import {
  finishScanRun,
  getSecrets,
  getUserDocument,
  insertNewJobs,
  startScanRun,
  type Job,
} from './queries'
import {
  enrich,
  fresh,
  passesWorkstyle,
  relevant,
  relevantPost,
  type RawJob,
  type UserDocument,
} from './scoring'

type SourceConfig = {
  enabled?: boolean
  kind?: string
  actorId?: string
  input?: Record<string, unknown>
}

type ClientScanResult = {
  gathered: number
  new: number
  sourceCounts: Record<string, number>
  sourceErrors: Record<string, string>
}

const DEFAULT_ACTORS: Record<string, string> = {
  linkedin: 'curious_coder/linkedin-jobs-scraper',
  linkedinPosts: 'harvestapi/linkedin-post-search',
  indeed: 'borderline/indeed-scraper',
  wuzzuf: 'blackfalcondata/wuzzuf-scraper',
  bayt: 'blackfalcondata/bayt-scraper',
}

export async function runClientScan(uid: string): Promise<ClientScanResult> {
  const runId = await startScanRun(uid, 'manual')
  const sourceCounts: Record<string, number> = {}
  const sourceErrors: Record<string, string> = {}
  let rawJobs: RawJob[] = []

  try {
    // always read the fresh doc so profile edits apply to the very next scan
    const userDoc = (await getUserDocument(uid)) as UserDocument & {
      sources?: Record<string, SourceConfig>
    }
    const profile = normalizeProfile(userDoc.profile)
    const queries = searchQueriesOf(profile)

    const secrets = await getSecrets(uid)
    const token = secrets.apifyToken.trim()
    if (!token) {
      throw new Error('Add your Apify token in Credentials before scanning on Spark.')
    }

    const sources = {
      ...defaultSources,
      ...(userDoc.sources ?? {}),
    } as Record<string, SourceConfig>
    const apifySources = Object.entries(sources).filter(
      ([, source]) => source.kind === 'apify' && source.enabled,
    )

    if (apifySources.length === 0) {
      throw new Error('Enable at least one Apify source before scanning on Spark.')
    }

    for (const [sourceId, source] of apifySources) {
      try {
        const actorId = source.actorId || DEFAULT_ACTORS[sourceId]
        if (!actorId) {
          throw new Error('Apify actor ID is missing.')
        }
        let mapped: RawJob[] = []
        for (const runInput of buildActorRuns(sourceId, actorId, source.input, profile)) {
          const rows = await runActor(token, actorId, runInput)
          const batch =
            sourceId === 'linkedinPosts'
              ? await mapPosts(rows, queries)
              : await Promise.all(rows.map((row) => mapGeneric(row, sourceId)))
          mapped = mapped.concat(batch)
        }
        if (sourceId === 'linkedinPosts') {
          mapped = mapped.filter((job) => relevantPost(job, queries))
        }
        // drops actor sentinel rows, e.g. wuzzuf's no_results record
        mapped = mapped.filter((job) => job.title)
        sourceCounts[sourceId] = mapped.length
        rawJobs = rawJobs.concat(mapped)
      } catch (error) {
        sourceCounts[sourceId] = 0
        sourceErrors[sourceId] =
          error instanceof Error ? error.message : String(error)
      }
    }

    const gathered = rawJobs.length
    const jobs = dedupe(rawJobs)
      .filter((job) => relevant(job, userDoc))
      .filter((job) => fresh(job, userDoc))
      // posts are leads without a structured location — workstyle gating would drop them all
      .filter((job) => job.source === 'linkedinPosts' || passesWorkstyle(job, userDoc))
      .map((job) => enrich(job, userDoc) as Job)
      .sort((a, b) => b.score - a.score)

    const newCount = await insertNewJobs(uid, jobs)
    await finishScanRun(uid, runId, {
      sourceCounts,
      sourceErrors,
      gathered,
      newCount,
    })
    return { gathered, new: newCount, sourceCounts, sourceErrors }
  } catch (error) {
    await finishScanRun(uid, runId, {
      sourceCounts,
      sourceErrors,
      gathered: rawJobs.length,
      newCount: 0,
      error: error instanceof Error ? error.message : String(error),
    })
    throw error
  }
}

async function runActor(
  token: string,
  actorId: string | undefined,
  runInput: Record<string, unknown>,
) {
  if (!actorId) {
    throw new Error('Apify actor ID is missing.')
  }

  const actorKey = encodeURIComponent(actorId.replace('/', '~'))
  const runResponse = await fetch(
    `https://api.apify.com/v2/acts/${actorKey}/runs?waitForFinish=120`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(runInput),
    },
  )
  const runData = await readApifyJson(runResponse)
  const datasetId = runData.data?.defaultDatasetId
  if (!datasetId) {
    return []
  }

  const itemsResponse = await fetch(
    `https://api.apify.com/v2/datasets/${datasetId}/items?clean=true`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  )
  const items = await readApifyJson(itemsResponse)
  return Array.isArray(items) ? items : []
}

async function readApifyJson(response: Response) {
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      data?.error?.message || data?.message || `Apify returned HTTP ${response.status}.`
    throw new Error(message)
  }
  return data
}

const ROLE_LINE =
  /(developer|engineer|designer|manager|analyst|accountant|specialist|consultant|architect|scientist|administrator|writer|teacher|مطور|مهندس|محاسب)/i

async function mapPosts(rows: Array<Record<string, unknown>>, queries: string[]) {
  const mapped = await Promise.all(rows.map((row) => mapLinkedinPost(row, queries)))
  return mapped.filter((job): job is RawJob => job !== null)
}

async function mapLinkedinPost(
  item: Record<string, unknown>,
  queries: string[],
): Promise<RawJob | null> {
  if (item.error) {
    return null
  }
  const content = String(item.content ?? '').trim()
  if (!content) {
    return null
  }
  const author =
    item.author && typeof item.author === 'object'
      ? (item.author as Record<string, unknown>)
      : {}
  const company = String(author.name ?? author.publicIdentifier ?? 'LinkedIn member')
  const postedAt = item.postedAt
  const posted = epoch(
    postedAt && typeof postedAt === 'object'
      ? (postedAt as Record<string, unknown>).date
      : postedAt,
  )
  const url = pickText(item, 'linkedinUrl', 'shareLinkedinUrl', 'url')
  const roleLine = content
    .split('\n')
    .map((line) => line.trim())
    .find((line) => ROLE_LINE.test(line))
  const title = (roleLine || String(item.query ?? '') || queries[0] || 'Hiring post')
    .slice(0, 120)
    .trim()
  return {
    id: await makeJobId('linkedinPosts', title, company, url),
    title,
    company,
    // poster headline — carries their region for scoring/CV pick
    location: String(author.info ?? ''),
    url,
    description: content,
    source: 'linkedinPosts',
    remote: '',
    tags: item.query ? [String(item.query)] : [],
    posted,
  }
}

async function mapGeneric(item: Record<string, unknown>, source: string): Promise<RawJob> {
  const title = pickText(item, 'title', 'jobTitle', 'job_title', 'positionName', 'name')
  const company = pickText(item, 'company', 'companyName', 'company_name', 'employer')
  const location = pickText(item, 'location', 'jobLocation', 'city', 'country')
  const url = pickText(item, 'url', 'jobUrl', 'job_url', 'link', 'applyUrl', 'apply_url')
  const description = pickText(
    item,
    'description',
    'jobDescription',
    'job_description',
    'summary',
    'details',
  )
  const posted = epoch(
    pickValue(item, 'posted', 'postedAt', 'posted_at', 'datePosted', 'createdAt', 'publishedAt'),
  )
  const tags = pickTags(item)
  return {
    id: await makeJobId(source, title, company, url),
    title,
    company,
    location,
    url,
    description,
    source,
    remote: isRemoteItem(item),
    tags,
    posted,
  }
}

function pickValue(item: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = item[key]
    if (value !== undefined && value !== null && value !== '') {
      return value
    }
  }
  return null
}

function pickText(item: Record<string, unknown>, ...keys: string[]) {
  const value = pickValue(item, ...keys)
  if (Array.isArray(value)) {
    return value.filter(Boolean).map(String).join(', ')
  }
  if (value && typeof value === 'object') {
    return Object.values(value).filter(Boolean).map(String).join(', ')
  }
  return String(value ?? '').trim()
}

function pickTags(item: Record<string, unknown>) {
  const value = pickValue(item, 'tags', 'skills', 'jobSkills', 'keywords')
  if (Array.isArray(value)) {
    return value.filter(Boolean).map(String)
  }
  if (typeof value === 'string') {
    return value
      .replaceAll('|', ',')
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
  }
  return []
}

function isRemoteItem(item: Record<string, unknown>) {
  const text = ['remote', 'workplace', 'workplaceType', 'jobType', 'location']
    .map((key) => pickText(item, key))
    .join(' ')
    .toLowerCase()
  if (text.includes('hybrid') || text.includes('remote') || text.includes('work from home')) {
    return true
  }
  if (text.includes('onsite') || text.includes('on-site') || text.includes('office')) {
    return false
  }
  return ''
}

function epoch(value: unknown) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  if (typeof value === 'number') {
    return value > 10_000_000_000 ? Math.floor(value / 1000) : value
  }
  const parsed = Date.parse(String(value))
  return Number.isNaN(parsed) ? null : Math.floor(parsed / 1000)
}

function dedupe(jobs: RawJob[]) {
  const seen = new Set<string>()
  return jobs.filter((job) => {
    if (seen.has(job.id)) {
      return false
    }
    seen.add(job.id)
    return true
  })
}

async function makeJobId(source: string, title: string, company: string, url: string) {
  const digest = await crypto.subtle.digest(
    'SHA-1',
    new TextEncoder().encode(`${source}|${url}|${title}|${company}`),
  )
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16)
}
