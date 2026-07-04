import type { ProfileSettings } from './queries'

export type CvExtraction = {
  headline: string
  skills: string[]
  seniority: string
  searchQueries: string[]
  targetCountries: string[]
}

// user-confirmed merge: detected values lead, nothing already saved is lost
export function mergeExtraction(
  profile: ProfileSettings,
  extraction: CvExtraction,
): ProfileSettings {
  return {
    ...profile,
    headline: extraction.headline || profile.headline,
    seniority: extraction.seniority || profile.seniority,
    skills: uniqueMerge(extraction.skills, profile.skills),
    searchQueries: uniqueMerge(extraction.searchQueries, profile.searchQueries),
    targetCountries: extraction.targetCountries.length
      ? extraction.targetCountries
      : profile.targetCountries,
  }
}

function uniqueMerge(primary: string[], secondary: string[]) {
  const seen = new Set<string>()
  return [...primary, ...secondary].filter((value) => {
    const key = value.toLowerCase()
    if (seen.has(key)) {
      return false
    }
    seen.add(key)
    return true
  })
}

export type AiExtractOptions = {
  baseUrl: string
  apiKey: string
  model: string
}

export type CvExtractResult = {
  extraction: CvExtraction
  method: 'ai' | 'deterministic'
}

// deterministic baseline always runs; AI only refines it and falls back silently
export async function extractCvProfile(
  text: string,
  ai?: AiExtractOptions | null,
): Promise<CvExtractResult> {
  if (ai?.baseUrl && ai.apiKey) {
    try {
      return { extraction: await extractWithAi(text, ai), method: 'ai' }
    } catch {
      // CORS/auth/network/bad JSON — deterministic result below
    }
  }
  return { extraction: extractProfileFromCv(text), method: 'deterministic' }
}

const SKILLS: string[] = [
  // web / frontend
  'HTML', 'CSS', 'SCSS', 'Sass', 'Less', 'Tailwind', 'Bootstrap', 'JavaScript',
  'TypeScript', 'React', 'Angular', 'AngularJS', 'Vue', 'Nuxt', 'Next.js',
  'Svelte', 'SolidJS', 'jQuery', 'Redux', 'MobX', 'NgRx', 'RxJS', 'Zustand',
  'Signals', 'Nx', 'Webpack', 'Vite', 'esbuild', 'Babel', 'Storybook',
  'Micro Frontend', 'SSR', 'Hydration', 'PWA', 'WebSockets', 'Web Components',
  'Material UI', 'Angular Material', 'Chakra UI', 'Ant Design', 'CDK',
  'Reactive Forms', 'Accessibility', 'WCAG', 'Responsive Design',
  // mobile
  'Flutter', 'Dart', 'Swift', 'SwiftUI', 'Objective-C', 'Kotlin', 'Android',
  'iOS', 'React Native', 'Xamarin', 'Ionic', 'Capacitor', 'Cordova',
  'Jetpack Compose',
  // backend
  'Node.js', 'Express', 'NestJS', 'Deno', 'Bun', 'Python', 'Django', 'Flask',
  'FastAPI', 'PHP', 'Laravel', 'Symfony', 'WordPress', 'Ruby', 'Rails', 'Java',
  'Spring', 'Spring Boot', 'C#', 'C++', '.NET', 'ASP.NET', 'Golang', 'Rust',
  'Elixir', 'Scala', 'Microservices', 'GraphQL', 'REST', 'gRPC', 'RabbitMQ',
  'Kafka', 'Celery', 'OAuth', 'JWT', 'WebRTC', 'Socket.io',
  // databases
  'SQL', 'MySQL', 'PostgreSQL', 'SQLite', 'MongoDB', 'DynamoDB', 'Cassandra',
  'Oracle', 'SQL Server', 'MariaDB', 'Elasticsearch', 'Neo4j', 'Supabase',
  'Firebase', 'Firestore', 'BigQuery', 'Snowflake', 'Redshift', 'Redis',
  // data / ML
  'Pandas', 'NumPy', 'SciPy', 'Scikit-learn', 'TensorFlow', 'PyTorch', 'Keras',
  'Machine Learning', 'Deep Learning', 'NLP', 'Computer Vision',
  'Data Analysis', 'Data Visualization', 'Power BI', 'Tableau', 'Looker',
  'Excel', 'ETL', 'Airflow', 'dbt', 'Spark', 'Hadoop', 'Databricks',
  'Data Warehouse', 'A/B Testing', 'Statistics', 'Jupyter', 'Matplotlib',
  // devops / cloud
  'AWS', 'Azure', 'GCP', 'Google Cloud', 'Docker', 'Kubernetes', 'Terraform',
  'Ansible', 'Jenkins', 'GitHub Actions', 'GitLab CI', 'CircleCI', 'CI/CD',
  'Linux', 'Bash', 'Nginx', 'Apache', 'Cloudflare', 'Vercel', 'Netlify',
  'Heroku', 'Serverless', 'Lambda', 'Prometheus', 'Grafana', 'Datadog', 'Git',
  // QA / testing
  'Selenium', 'Cypress', 'Playwright', 'Jest', 'Vitest', 'Mocha', 'JUnit',
  'PyTest', 'Manual Testing', 'Automation Testing', 'Unit Testing', 'TDD',
  'Postman', 'JMeter', 'Appium', 'Load Testing',
  // design
  'Figma', 'Sketch', 'Adobe XD', 'Photoshop', 'Illustrator', 'InDesign',
  'After Effects', 'UI/UX', 'Wireframing', 'Prototyping', 'Design Systems',
  'User Research', 'Usability Testing', 'Branding', 'Typography',
  // PM / agile
  'Agile', 'Scrum', 'Kanban', 'Jira', 'Confluence', 'Trello', 'Asana',
  'Product Management', 'Project Management', 'Stakeholder Management',
  'Roadmap', 'OKRs', 'Sprint Planning', 'Risk Management', 'PMP', 'Prince2',
  // finance / accounting
  'Accounting', 'Bookkeeping', 'QuickBooks', 'Xero', 'SAP', 'ERP',
  'Financial Analysis', 'Financial Reporting', 'Financial Modeling',
  'Budgeting', 'Forecasting', 'Auditing', 'Internal Audit', 'Tax', 'VAT',
  'Payroll', 'Accounts Payable', 'Accounts Receivable', 'General Ledger',
  'Reconciliation', 'IFRS', 'GAAP', 'Cost Accounting', 'CPA', 'CMA',
  'Treasury', 'Cash Flow',
  // marketing / sales / office
  'SEO', 'SEM', 'Google Ads', 'Facebook Ads', 'Google Analytics',
  'Content Marketing', 'Social Media', 'Email Marketing', 'CRM', 'Salesforce',
  'HubSpot', 'Copywriting', 'Lead Generation', 'E-commerce', 'Shopify',
  'Customer Service', 'Microsoft Office',
]

const SKILL_ALIASES: Record<string, string[]> = {
  'Node.js': ['nodejs', 'node js'],
  'Next.js': ['nextjs', 'next js'],
  Vue: ['vue.js', 'vuejs'],
  React: ['react.js', 'reactjs'],
  '.NET': ['dotnet', 'dot net'],
  'CI/CD': ['ci-cd', 'ci cd'],
  'UI/UX': ['ux/ui', 'ui-ux', 'ux design', 'ui design'],
  Golang: ['go lang'],
  PostgreSQL: ['postgres'],
  Kubernetes: ['k8s'],
  'Micro Frontend': ['micro-frontend', 'microfrontend', 'micro frontends'],
}

const ROLE_WORDS =
  'Developer|Engineer|Designer|Manager|Analyst|Accountant|Consultant|Architect|Specialist|Scientist|Administrator|Auditor|Bookkeeper|Marketer|Writer|Teacher|Nurse'

const ROLE_RE = new RegExp(
  `\\b([A-Za-z][A-Za-z .+#/&-]{0,40}?\\b(?:${ROLE_WORDS}))\\b`,
  'g',
)
const ROLE_LINE_RE = new RegExp(`\\b(?:${ROLE_WORDS})\\b`, 'i')

const LOCATION_HINTS: Array<[string, string]> = [
  ['egypt', 'Egypt'], ['cairo', 'Egypt'], ['giza', 'Egypt'], ['alexandria', 'Egypt'], ['مصر', 'Egypt'],
  ['saudi arabia', 'Saudi Arabia'], ['saudi', 'Saudi Arabia'], ['ksa', 'Saudi Arabia'],
  ['riyadh', 'Saudi Arabia'], ['jeddah', 'Saudi Arabia'], ['dammam', 'Saudi Arabia'],
  ['united arab emirates', 'UAE'], ['uae', 'UAE'], ['dubai', 'UAE'], ['abu dhabi', 'UAE'], ['sharjah', 'UAE'],
  ['qatar', 'Qatar'], ['doha', 'Qatar'],
  ['kuwait', 'Kuwait'],
  ['bahrain', 'Bahrain'], ['manama', 'Bahrain'],
  ['oman', 'Oman'], ['muscat', 'Oman'],
  ['jordan', 'Jordan'], ['amman', 'Jordan'],
  ['united kingdom', 'UK'], ['london', 'UK'], ['manchester', 'UK'],
  ['united states', 'USA'], ['usa', 'USA'], ['new york', 'USA'], ['san francisco', 'USA'],
  ['seattle', 'USA'], ['austin', 'USA'], ['chicago', 'USA'], ['boston', 'USA'],
  ['germany', 'Germany'], ['berlin', 'Germany'], ['munich', 'Germany'],
  ['france', 'France'], ['paris', 'France'],
  ['canada', 'Canada'], ['toronto', 'Canada'], ['vancouver', 'Canada'],
  ['netherlands', 'Netherlands'], ['amsterdam', 'Netherlands'],
  ['spain', 'Spain'], ['madrid', 'Spain'], ['barcelona', 'Spain'],
  ['poland', 'Poland'], ['warsaw', 'Poland'],
  ['ireland', 'Ireland'], ['dublin', 'Ireland'],
  ['australia', 'Australia'], ['sydney', 'Australia'], ['melbourne', 'Australia'],
  ['india', 'India'], ['bangalore', 'India'], ['mumbai', 'India'],
]

export function extractProfileFromCv(text: string): CvExtraction {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const lower = text.toLowerCase()

  const skills = SKILLS.filter((skill) => hasTerm(lower, skill))
  const titles = detectTitles(lines, text)
  const headline = titles[0] ?? ''
  const seniority = detectSeniority(titles, lower)
  const targetCountries = detectCountries(lower)

  let searchQueries = titles.map(cleanQuery).filter(Boolean)
  if (searchQueries.length === 0) {
    searchQueries = skills.slice(0, 2)
  }

  return {
    headline,
    skills,
    seniority,
    searchQueries: unique(searchQueries).slice(0, 5),
    targetCountries,
  }
}

function hasTerm(lowerText: string, skill: string) {
  const candidates = [skill.toLowerCase(), ...(SKILL_ALIASES[skill] ?? [])]
  return candidates.some((candidate) => termRegex(candidate).test(lowerText))
}

function termRegex(term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i')
}

function detectTitles(lines: string[], text: string) {
  const titles: string[] = []
  // the role usually sits in the top lines, right under the name
  for (const line of lines.slice(0, 10)) {
    if (line.length <= 60 && ROLE_LINE_RE.test(line)) {
      titles.push(collapse(line))
    }
  }
  // capitalized role phrases anywhere else, e.g. 'Senior Accountant'
  for (const match of text.matchAll(ROLE_RE)) {
    titles.push(collapse(match[1]))
  }
  return unique(titles).slice(0, 5)
}

function cleanQuery(title: string) {
  return collapse(
    title.replace(/^(senior|junior|lead|principal|staff|sr\.?|jr\.?|mid-level|mid)\s+/i, ''),
  )
}

function detectSeniority(titles: string[], lower: string) {
  const scopes = [titles.join(' ').toLowerCase(), lower]
  for (const scope of scopes) {
    if (/\b(lead|principal|staff|head of)\b/.test(scope)) {
      return 'lead'
    }
    if (/\b(senior|sr\.?)\b/.test(scope)) {
      return 'senior'
    }
    if (/\b(junior|jr\.?)\b/.test(scope)) {
      return 'junior'
    }
  }
  const years = [...lower.matchAll(/(\d{1,2})\+?\s*years?/g)]
    .map((match) => Number(match[1]))
    .filter((value) => value > 0 && value < 40)
  if (years.length) {
    const top = Math.max(...years)
    return top >= 7 ? 'senior' : top >= 3 ? 'mid' : 'junior'
  }
  return ''
}

function detectCountries(lower: string) {
  const found: string[] = []
  for (const [hint, country] of LOCATION_HINTS) {
    const matched = /^[a-z]/.test(hint)
      ? termRegex(hint).test(lower)
      : lower.includes(hint)
    if (matched && !found.includes(country)) {
      found.push(country)
    }
  }
  return found
}

function collapse(value: string) {
  return value.replace(/\s+/g, ' ').trim()
}

function unique(values: string[]) {
  const seen = new Set<string>()
  return values.filter((value) => {
    const key = value.toLowerCase()
    if (seen.has(key)) {
      return false
    }
    seen.add(key)
    return true
  })
}

const AI_PROMPT = `Extract a job-search profile from this CV. Reply with ONLY a JSON object, no prose, shaped exactly like:
{"headline": string, "skills": string[], "seniority": "junior"|"mid"|"senior"|"lead", "searchQueries": string[], "targetCountries": string[]}
searchQueries are 3-5 job titles to search job boards with. targetCountries are countries the person lives in or targets.

CV:
`

async function extractWithAi(text: string, ai: AiExtractOptions): Promise<CvExtraction> {
  const response = await fetch(`${ai.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${ai.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: ai.model,
      temperature: 0,
      messages: [{ role: 'user', content: AI_PROMPT + text.slice(0, 12_000) }],
    }),
  })
  if (!response.ok) {
    throw new Error(`AI returned HTTP ${response.status}`)
  }
  const data = await response.json()
  const content = String(data?.choices?.[0]?.message?.content ?? '')
  const raw = JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, ''))
  const extraction: CvExtraction = {
    headline: typeof raw.headline === 'string' ? raw.headline.trim() : '',
    skills: cleanList(raw.skills),
    seniority: typeof raw.seniority === 'string' ? raw.seniority.trim().toLowerCase() : '',
    searchQueries: cleanList(raw.searchQueries).slice(0, 5),
    targetCountries: cleanList(raw.targetCountries),
  }
  if (!extraction.skills.length && !extraction.searchQueries.length) {
    throw new Error('AI extraction came back empty')
  }
  return extraction
}

function cleanList(value: unknown) {
  if (!Array.isArray(value)) {
    return []
  }
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
}
