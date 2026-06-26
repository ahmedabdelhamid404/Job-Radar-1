const projectId = 'job-radar-43817'
const authBaseUrl =
  'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
const firestoreBaseUrl = `http://127.0.0.1:8080/v1/projects/${projectId}/databases/(default)/documents`
const functionUrl = `http://127.0.0.1:5001/${projectId}/europe-west1/run_scan_now`

function toFirestoreValue(value) {
  if (value === null || value === undefined) {
    return { nullValue: null }
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value }
  }
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value }
  }
  if (typeof value === 'string') {
    return { stringValue: value }
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(toFirestoreValue) } }
  }
  return {
    mapValue: {
      fields: Object.fromEntries(
        Object.entries(value).map(([key, nested]) => [
          key,
          toFirestoreValue(nested),
        ]),
      ),
    },
  }
}

function toFirestoreFields(data) {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, toFirestoreValue(value)]),
  )
}

async function signUp(email, password) {
  const response = await fetch(`${authBaseUrl}/accounts:signUp?key=demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  })
  const body = await response.json()

  if (!response.ok) {
    throw new Error(JSON.stringify(body))
  }

  return { uid: body.localId, token: body.idToken, email }
}

async function writeUser(account) {
  const userDoc = {
    email: account.email,
    displayName: '',
    timezone: 'Africa/Cairo',
    onboarded: true,
    profile: {
      headline: 'Senior Angular / Front-end Engineer',
      summaryNotes: '',
      skills: ['Angular', 'TypeScript', 'RxJS', 'Frontend'],
      seniority: 'senior',
      mustHaveAny: ['angular', 'frontend', 'front-end', 'front end'],
      excludeTerms: ['intern', 'internship', 'trainee', 'graduate', 'apprentice'],
      excludeStacks: ['.net', 'asp.net', 'dotnet', 'full stack', 'backend'],
      workStyle: {
        remote: true,
        hybridEgypt: true,
        onsite: false,
        relocation: false,
      },
      markets: {
        remoteIntl: true,
        gulf: true,
        egypt: true,
      },
      searchQueries: ['angular'],
      maxAgeDays: 3650,
    },
    sources: {
      remoteok: { enabled: true },
      remotive: { enabled: true },
      arbeitnow: { enabled: false },
      jobicy: { enabled: true },
      weworkremotely: { enabled: false },
      himalayas: { enabled: false },
    },
    alerts: {
      telegram: {
        enabled: false,
        chatId: '',
        sendHours: [8],
        lastSentAt: null,
      },
      email: {
        enabled: false,
        to: '',
      },
    },
    ai: {
      enabled: false,
      model: 'mimo-v2.5-pro-free',
    },
    cv: {
      fileName: '',
      storagePath: '',
      uploadedAt: null,
      parsedText: '',
      structured: {},
    },
  }

  const response = await fetch(`${firestoreBaseUrl}/users/${account.uid}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${account.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: toFirestoreFields(userDoc) }),
  })

  if (!response.ok) {
    throw new Error(await response.text())
  }
}

async function callRunScan(token) {
  const response = await fetch(functionUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ data: {} }),
  })
  const body = await response.json()

  if (!response.ok || body.error) {
    throw new Error(JSON.stringify(body))
  }

  return body.result
}

async function listCollection(path, token) {
  const response = await fetch(`${firestoreBaseUrl}/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const body = await response.json()

  if (!response.ok) {
    throw new Error(JSON.stringify(body))
  }

  return body.documents ?? []
}

const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
const account = await signUp(`phase3-${suffix}@example.test`, 'phase3-password')
await writeUser(account)

const scan = await callRunScan(account.token)
const jobs = await listCollection(`users/${account.uid}/jobs`, account.token)
const runs = await listCollection(`users/${account.uid}/runs`, account.token)

if (scan.gathered < 1) {
  throw new Error(`Expected gathered jobs. Result: ${JSON.stringify(scan)}`)
}

if (scan.new < 1 || jobs.length < 1) {
  throw new Error(
    `Expected new jobs in Firestore. Result: ${JSON.stringify({
      scan,
      jobDocs: jobs.length,
    })}`,
  )
}

if (runs.length < 1) {
  throw new Error('Expected a run log document')
}

console.log(
  JSON.stringify({
    gathered: scan.gathered,
    new: scan.new,
    jobDocs: jobs.length,
    runDocs: runs.length,
  }),
)
