const projectId = 'job-radar-43817'
const authBaseUrl =
  'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
const firestoreBaseUrl = `http://127.0.0.1:8080/v1/projects/${projectId}/databases/(default)/documents`

function value(input) {
  if (input === null || input === undefined) {
    return { nullValue: null }
  }
  if (typeof input === 'boolean') {
    return { booleanValue: input }
  }
  if (typeof input === 'number') {
    return Number.isInteger(input)
      ? { integerValue: String(input) }
      : { doubleValue: input }
  }
  if (typeof input === 'string') {
    return { stringValue: input }
  }
  if (Array.isArray(input)) {
    return { arrayValue: { values: input.map(value) } }
  }
  return {
    mapValue: {
      fields: Object.fromEntries(
        Object.entries(input).map(([key, nested]) => [key, value(nested)]),
      ),
    },
  }
}

function fields(input) {
  return Object.fromEntries(
    Object.entries(input).map(([key, nested]) => [key, value(nested)]),
  )
}

async function signUp() {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const response = await fetch(`${authBaseUrl}/accounts:signUp?key=demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `phase4-${suffix}@example.test`,
      password: 'phase4-password',
      returnSecureToken: true,
    }),
  })
  const body = await response.json()

  if (!response.ok) {
    throw new Error(JSON.stringify(body))
  }

  return { uid: body.localId, token: body.idToken }
}

async function patchDocument(path, token, data, mask = Object.keys(data)) {
  const maskQuery = mask
    .map((fieldPath) => `updateMask.fieldPaths=${encodeURIComponent(fieldPath)}`)
    .join('&')
  const response = await fetch(`${firestoreBaseUrl}/${path}?${maskQuery}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: fields(data) }),
  })

  if (!response.ok) {
    throw new Error(await response.text())
  }
}

async function getDocument(path, token) {
  const response = await fetch(`${firestoreBaseUrl}/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const body = await response.json()

  if (!response.ok) {
    throw new Error(JSON.stringify(body))
  }

  return body
}

const account = await signUp()
await patchDocument(`users/${account.uid}`, account.token, {
  email: 'phase4@example.test',
  onboarded: true,
})

await patchDocument(`users/${account.uid}/jobs/job1`, account.token, {
  id: 'job1',
  title: 'Senior Angular Engineer',
  company: 'Example',
  location: 'Remote',
  url: 'https://example.test/job',
  source: 'Smoke',
  market: 'remote/intl',
  remote: 'remote',
  score: 88,
  cv: 'International',
  pitch: 'Matches Angular.',
  matched: ['Angular'],
  status: 'new',
  tags: ['Angular'],
  description: '',
  posted: null,
})

await patchDocument(
  `users/${account.uid}/jobs/job1`,
  account.token,
  { status: 'applied' },
  ['status'],
)

const job = await getDocument(`users/${account.uid}/jobs/job1`, account.token)
const status = job.fields?.status?.stringValue

if (status !== 'applied') {
  throw new Error(`Expected applied, got ${status}`)
}

console.log(JSON.stringify({ status }))
