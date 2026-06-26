const projectId = 'job-radar-43817'
const authBaseUrl =
  'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
const firestoreBaseUrl = `http://127.0.0.1:8080/v1/projects/${projectId}/databases/(default)/documents`

const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
const password = 'phase2-password'

async function signUp(email) {
  const response = await fetch(`${authBaseUrl}/accounts:signUp?key=demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      returnSecureToken: true,
    }),
  })
  const body = await response.json()

  if (!response.ok) {
    throw new Error(JSON.stringify(body))
  }

  return {
    uid: body.localId,
    token: body.idToken,
    email,
  }
}

async function writeOwnProfile(account) {
  const response = await fetch(`${firestoreBaseUrl}/users/${account.uid}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${account.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        email: { stringValue: account.email },
        displayName: { stringValue: '' },
        timezone: { stringValue: 'Africa/Cairo' },
        onboarded: { booleanValue: false },
      },
    }),
  })

  if (!response.ok) {
    throw new Error(await response.text())
  }
}

async function readProfile(uid, token) {
  return fetch(`${firestoreBaseUrl}/users/${uid}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

const first = await signUp(`phase2-a-${suffix}@example.test`)
await writeOwnProfile(first)

const second = await signUp(`phase2-b-${suffix}@example.test`)
await writeOwnProfile(second)

const ownerRead = await readProfile(first.uid, first.token)
if (!ownerRead.ok) {
  throw new Error(`Owner read failed: ${await ownerRead.text()}`)
}

const crossUserRead = await readProfile(second.uid, first.token)
if (crossUserRead.ok || crossUserRead.status !== 403) {
  throw new Error(
    `Cross-user read should be forbidden. Status: ${crossUserRead.status}`,
  )
}

console.log(
  JSON.stringify({
    createdUsers: 2,
    ownerRead: true,
    crossUserReadBlocked: true,
  }),
)
