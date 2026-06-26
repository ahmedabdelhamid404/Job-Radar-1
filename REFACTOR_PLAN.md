# Job Radar Refactor Plan (Multi-tenant Firebase SaaS)

Purpose: this is the prescriptive implementation plan for refactoring the current
single-user Python/Flask job radar into a Firebase-hosted, multi-user SaaS.

Implement phases in order. Each phase has an acceptance check. Do not start the
next phase until the previous phase passes.

---

## 0. Locked Decisions

| Area | Decision |
|---|---|
| Frontend | React + Vite + TypeScript, Tailwind CSS, TanStack Query, React Router. Hosted on Firebase Hosting. |
| Backend | Python 3.12 Cloud Functions for Firebase, 2nd gen, via `firebase-functions` and `firebase-admin`. |
| Database | Cloud Firestore replaces SQLite. |
| File storage | Firebase Storage for CV uploads. |
| Auth | Firebase Auth with Email/Password and Google sign-in. |
| Scheduling | Scheduled Cloud Functions using Python `scheduler_fn.on_schedule`, hourly, then per-profile dispatch. |
| Tenancy | One profile per Firebase Auth user. All user data is keyed by `uid`. |
| Credentials | Bring-your-own keys. Each user stores their own Apify token, Bynara key, Telegram bot token, and SMTP credentials. |
| Sources at launch | No-key sources: RemoteOK, Remotive, Arbeitnow, Jobicy, WeWorkRemotely, Himalayas. Apify sources: LinkedIn, Indeed, Wuzzuf, Bayt. Existing Jooble/Adzuna wrappers are intentionally not launch sources; they can be re-added later as optional BYO-key sources. |
| AI provider | Bynara router, OpenAI-compatible. Default base URL: `https://router.bynara.id/v1`. Used for CV structuring, cover letters, interview prep, and per-job chat. |
| LLM client | Python `openai` SDK with `base_url` overridden. |

Firebase project:

```json
{
  "displayName": "Job-Radar",
  "projectId": "job-radar-43817",
  "projectNumber": "557680875143",
  "resourceLocationId": "[Not specified]"
}
```

Repo layout after refactor:

```text
/web
/functions
/firestore.rules
/storage.rules
/firebase.json
/.firebaserc
/legacy
REFACTOR_PLAN.md
README.md
```

`.firebaserc` must use:

```json
{
  "projects": {
    "default": "job-radar-43817"
  }
}
```

---

## 1. Current Code: Keep, Drop, Move

Keep and port:

- `score.py`: port `relevant`, `passes_workstyle`, `fresh`, `score`,
  `pick_cv`, `market_of`, `pitch`, and the region/remote/hybrid helpers into
  `functions/core/scoring.py`.
- `sources.py`: port only the no-key source fetchers into
  `functions/sources/free.py`: `remoteok`, `remotive`, `arbeitnow`, `jobicy`,
  `weworkremotely`, `himalayas`, plus shared helpers `_mk`, `_id`, `_epoch`.
- The canonical internal job dict starts with the shape from `sources._mk(...)`
  and is enriched by the pipeline.
- Telegram digest HTML formatting from `radar.py::notify` moves to
  `functions/core/telegram.py`, but the dashboard URL must become the hosted
  app URL, not `localhost`.
- `alerts.py::send_email` moves to `functions/core/email_alert.py`.

Drop or replace:

- `db.py` is replaced by Firestore helpers in `functions/core/store.py`.
- `config.yaml` is replaced by per-user Firestore profile docs.
- `dashboard.py` and `templates/` are replaced by the React app in `/web`.
- `run.sh`, `dashboard.sh`, and cron are replaced by Scheduled Cloud Functions
  and Firebase Hosting.
- `alerts.py::send_desktop` is dropped because cloud functions cannot use
  desktop `notify-send`.
- Jooble and Adzuna are not launch sources. Keep their old code only inside
  `/legacy` unless a later phase explicitly re-adds them.

Move:

- At the start of Phase 1, move the current app into `/legacy/` so it remains
  available for reference.
- Delete `/legacy/` only in Phase 9 after production smoke testing passes.

---

## 2. Firestore Data Model

Field names below are normative. Use camelCase in Firestore and TypeScript.
When porting Python code that currently reads snake_case config keys, map those
keys explicitly in `functions/core/scoring.py`.

Snake_case to camelCase mapping for scoring:

| Old config key | New Firestore path |
|---|---|
| `cfg["profile"]["must_have_any"]` | `user["profile"]["mustHaveAny"]` |
| `cfg["profile"]["exclude_terms"]` | `user["profile"]["excludeTerms"]` |
| `cfg["profile"]["exclude_stacks"]` | `user["profile"]["excludeStacks"]` |
| `cfg["work_style"]["hybrid_egypt"]` | `user["profile"]["workStyle"]["hybridEgypt"]` |
| `cfg["work_style"]["remote"]` | `user["profile"]["workStyle"]["remote"]` |
| `cfg["search"]["queries"]` | `user["profile"]["searchQueries"]` |
| `cfg["search"]["max_age_days"]` | `user["profile"]["maxAgeDays"]` |
| `cfg["markets"]["remote_intl"]` | `user["profile"]["markets"]["remoteIntl"]` |

### `users/{uid}`

```jsonc
{
  "email": "string",
  "displayName": "string",
  "timezone": "Africa/Cairo",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp",
  "onboarded": false,

  "profile": {
    "headline": "Senior Angular / Front-end Engineer",
    "summaryNotes": "free text for AI and matching",
    "skills": ["Angular", "TypeScript", "RxJS", "NgRx", "Signals"],
    "seniority": "senior",
    "mustHaveAny": ["angular"],
    "excludeTerms": ["intern", "internship", "trainee", "graduate", "apprentice"],
    "excludeStacks": [".net", "asp.net", "dotnet", "full stack", "fullstack", "full-stack", "backend", "back end", "back-end"],
    "workStyle": {
      "remote": true,
      "hybridEgypt": true,
      "onsite": false,
      "relocation": false
    },
    "markets": {
      "remoteIntl": true,
      "gulf": true,
      "egypt": true
    },
    "searchQueries": ["angular", "angular developer", "frontend engineer", "front end developer", "senior frontend"],
    "maxAgeDays": 7
  },

  "sources": {
    "remoteok": { "enabled": true },
    "remotive": { "enabled": true },
    "arbeitnow": { "enabled": true },
    "jobicy": { "enabled": true },
    "weworkremotely": { "enabled": true },
    "himalayas": { "enabled": true },
    "linkedin": { "enabled": false, "kind": "apify", "actorId": "<default>", "input": { "location": "Egypt", "rows": 50 } },
    "indeed": { "enabled": false, "kind": "apify", "actorId": "<default>", "input": { "country": "eg", "rows": 50 } },
    "wuzzuf": { "enabled": false, "kind": "apify", "actorId": "<default>", "input": { "rows": 50 } },
    "bayt": { "enabled": false, "kind": "apify", "actorId": "<default>", "input": { "rows": 50 } }
  },

  "alerts": {
    "telegram": { "enabled": true, "chatId": "string", "sendHours": [8, 13, 19], "lastSentAt": "Timestamp|null" },
    "email": { "enabled": false, "to": "string" }
  },

  "ai": {
    "enabled": true,
    "model": "mimo-v2.5-pro-free"
  },

  "cv": {
    "fileName": "string",
    "storagePath": "cvs/{uid}/<file>",
    "uploadedAt": "Timestamp|null",
    "parsedText": "string",
    "structured": {}
  }
}
```

### `secrets/{uid}`

```jsonc
{
  "apifyToken": "string",
  "bynaraKey": "sk-nry-...",
  "bynaraBaseUrl": "https://router.bynara.id/v1",
  "telegramBotToken": "string",
  "smtp": {
    "host": "",
    "port": 587,
    "user": "",
    "pass": ""
  }
}
```

Security rule for Phase 1-8: only `request.auth.uid == uid` can read/write.
The UI may show owner-readable secrets as masked fields. If Improvement I-9 is
implemented, replace direct client writes with a `set_secrets` callable and make
the client read only secret status booleans, never plaintext values.

### `users/{uid}/jobs/{jobId}`

`jobId` is the existing 16-character SHA1 hash produced by `sources._id(...)`.
Store `id` too so the Python dict shape remains intact after reads.

```jsonc
{
  "id": "same as jobId",
  "title": "string",
  "company": "string",
  "location": "string",
  "url": "string",
  "description": "string",
  "source": "string",
  "remote": "remote|hybrid|",
  "tags": ["string"],
  "posted": "epochSeconds|null",

  "market": "gulf|egypt|remote/intl",
  "score": 0,
  "scoreBreakdown": {
    "skillHits": ["Angular"],
    "skillPoints": 0,
    "angularTitleBonus": 0,
    "angularBodyBonus": 0,
    "cleanAngularTitleBonus": 0,
    "frontendTitleBonus": 0,
    "seniorityBonus": 0,
    "juniorPenalty": 0,
    "remoteBonus": 0
  },
  "cv": "International|Gulf|Egypt",
  "pitch": "string",
  "matched": ["Angular", "RxJS"],
  "status": "new",
  "firstSeen": "Timestamp",
  "lastSeen": "Timestamp",
  "ai": {
    "coverLetter": "string|null",
    "interviewPrep": "string|null",
    "lastChatAt": "Timestamp|null"
  }
}
```

Allowed statuses: `new`, `applied`, `interviewing`, `offer`, `rejected`,
`dismissed`.

### `users/{uid}/jobs/{jobId}/chat/{msgId}`

```jsonc
{
  "role": "user|assistant",
  "content": "string",
  "createdAt": "Timestamp"
}
```

### `users/{uid}/runs/{runId}`

```jsonc
{
  "trigger": "manual|scheduled",
  "startedAt": "Timestamp",
  "finishedAt": "Timestamp|null",
  "sourceCounts": { "remoteok": 120, "linkedin": 50 },
  "sourceErrors": { "remoteok": "string" },
  "gathered": 412,
  "newCount": 7,
  "error": "string|null"
}
```

---

## 3. Security Rules

`firestore.rules`:

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function owner(uid) {
      return request.auth != null && request.auth.uid == uid;
    }

    match /users/{uid} {
      allow read, write: if owner(uid);
      match /{sub=**} {
        allow read, write: if owner(uid);
      }
    }

    match /secrets/{uid} {
      allow read, write: if owner(uid);
    }
  }
}
```

`storage.rules`:

```js
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /cvs/{uid}/{file=**} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null
                            && request.auth.uid == uid
                            && request.resource.size < 10 * 1024 * 1024;
      allow delete: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

Reason for split Storage rules: `request.resource` is only valid for writes.

---

## 4. Backend: `/functions` (Python)

### 4.1 Structure

```text
functions/
  main.py
  requirements.txt
  core/
    store.py
    scoring.py
    telegram.py
    email_alert.py
    ai.py
    cv.py
    schedule.py
  sources/
    base.py
    free.py
    apify.py
  pipeline.py
```

`requirements.txt`:

```text
firebase-functions
firebase-admin
requests
feedparser
apify-client
openai
pypdf
python-docx
pytz
```

### 4.2 Source Registry

- `sources/base.py` defines `SOURCES`.
- Each source exposes `fetch(user, secrets) -> list[JobDict]`.
- `FreeSource` wraps the no-key fetchers.
- `ApifySource` wraps `run_actor`.
- `pipeline.gather()` iterates `user["sources"]`, runs enabled sources only,
  catches per-source exceptions, records `sourceCounts` and `sourceErrors`, and
  never aborts the whole scan because one source failed.
- Remotive and Jobicy must run once per `profile.searchQueries` item, preserving
  current behavior from `radar.gather`.

### 4.3 Apify Runner

```python
from apify_client import ApifyClient

def run_actor(token, actor_id, run_input) -> list[dict]:
    client = ApifyClient(token)
    run = client.actor(actor_id).call(run_input=run_input, timeout_secs=120)
    return client.dataset(run["defaultDatasetId"]).list_items().items
```

Provide one mapper per actor: `map_linkedin`, `map_indeed`, `map_wuzzuf`,
`map_bayt`. Each mapper converts actor output into the canonical `_mk(...)`
job dict.

`DEFAULT_ACTORS` is a Phase 5 deliverable, not a hidden architecture decision.
During Phase 5, verify current public Apify Store actors and record their IDs in
`functions/sources/apify.py`. If an actor requires cookies, support an optional
`input.cookies` field and show that field in Settings/Sources.

### 4.4 Scoring

- Port every function from `score.py`.
- Preserve current behavior unless the Firestore key mapping above requires a
  naming change.
- `score(j, user)` must return `(score, matched, scoreBreakdown)`.
- Keep deterministic heuristic scoring as the default. AI re-rank is not part
  of the launch implementation.

### 4.5 Pipeline

```python
def run_scan(uid, trigger="manual") -> dict:
    user = store.get_user(uid)
    secrets = store.get_secrets(uid)
    run_id = store.start_run(uid, trigger)
    raw, counts, errors = gather(user, secrets)
    new = []

    for job in dedup(raw):
        if not relevant(job, user):
            continue
        if not fresh(job, user):
            continue
        if not passes_workstyle(job, user):
            continue
        if store.job_exists(uid, job["id"]):
            continue
        enriched = enrich(job, user)
        store.insert_job(uid, enriched)
        new.append(enriched)

    store.finish_run(uid, run_id, counts, errors, len(raw), len(new))
    return {"gathered": len(raw), "new": len(new), "jobs": new}
```

### 4.6 Cloud Functions

Use Python callable functions from `firebase_functions.https_fn` and scheduled
functions from `firebase_functions.scheduler_fn`.

Callable functions require `request.auth`.

| Function | Input | Behavior | Output |
|---|---|---|---|
| `run_scan_now` | `{}` | `pipeline.run_scan(uid, "manual")` | `{gathered, new}` |
| `parse_cv` | `{}` | Extract CV text from Storage, save `cv.parsedText`, optionally save `cv.structured` when AI is enabled and configured. | `{ok, chars}` |
| `ai_cover_letter` | `{jobId}` | Generate and save `jobs/{jobId}.ai.coverLetter`. | `{text}` |
| `ai_interview_prep` | `{jobId}` | Generate and save `jobs/{jobId}.ai.interviewPrep`. | `{text}` |
| `ai_chat` | `{jobId, message}` | Append user message, call Bynara with job/CV/profile/history context, append assistant message. | `{reply}` |
| `send_test_telegram` | `{}` | Send `Job Radar connected` to the user's bot/chat. | `{ok, info}` |
| `validate_keys` | `{which}` | Ping Apify `/v2/users/me` and/or Bynara `/v1/models` with stored secrets. | `{apify: bool, bynara: bool}` |

Client-side Firestore SDK handles CRUD for profile, source settings, alert
settings, AI settings, job reads, and job status updates.

Scheduled function:

```python
from firebase_functions import scheduler_fn

@scheduler_fn.on_schedule(schedule="every 60 minutes", region="europe-west1")
def hourly_dispatch(event: scheduler_fn.ScheduledEvent) -> None:
    ...
```

Behavior:

- Page through `users`.
- For each user, if any source is enabled and the user's timezone/current hour
  passes the schedule helper, run `run_scan(uid, "scheduled")`.
- If Telegram or email alert hours match, send only unsent new jobs and update
  `lastSentAt`.
- Wrap each user in try/except so one failure cannot break the batch.

### 4.7 AI Module

```python
from openai import OpenAI

def client_for(secrets):
    return OpenAI(
        api_key=secrets["bynaraKey"],
        base_url=secrets.get("bynaraBaseUrl", "https://router.bynara.id/v1"),
    )

def chat(secrets, model, messages, max_tokens=1200):
    response = client_for(secrets).chat.completions.create(
        model=model,
        messages=messages,
        max_tokens=max_tokens,
    )
    return response.choices[0].message.content
```

Default model comes from `users/{uid}.ai.model`, falling back to
`mimo-v2.5-pro-free`.

Model list for the UI:

- `mimo-v2.5-free`
- `mimo-v2.5-pro-free`
- `mistral-large`
- `mistral-medium-3-5`

### 4.8 CV Extraction

- Download from `users/{uid}.cv.storagePath` via Admin SDK.
- Use `pypdf` for PDF and `python-docx` for DOCX.
- Cap extracted text to roughly 20,000 characters.
- Store text in `users/{uid}.cv.parsedText`.

---

## 5. Frontend: `/web` (React + Vite + TypeScript)

### 5.1 Structure

```text
web/
  src/
    lib/firebase.ts
    lib/api.ts
    lib/queries.ts
    auth/AuthProvider.tsx
    pages/Login.tsx
    pages/Onboarding.tsx
    pages/Dashboard.tsx
    pages/JobDetail.tsx
    pages/settings/Profile.tsx
    pages/settings/Sources.tsx
    pages/settings/Credentials.tsx
    pages/settings/CV.tsx
    components/
  index.html
  vite.config.ts
  tailwind.config.js
```

### 5.2 Behavior

- Login: Email/Password and Google sign-in. Create `users/{uid}` skeleton on
  first login. Redirect to `/onboarding` when `onboarded` is false.
- Onboarding:
  1. Basics: headline, timezone, seniority, summary notes.
  2. Skills, work style, markets, search queries, max age days. Prefill from
     `config.example.yaml`.
  3. Credentials: Apify token, Bynara key, model, Telegram bot token/chat ID,
     optional SMTP. Test buttons call `validate_keys` and `send_test_telegram`.
  4. Sources: toggle each source; Apify sources expose actor ID and input JSON.
  5. CV upload to Storage, then call `parse_cv`.
- Dashboard: status tabs, job cards, score breakdown, matched skills, market,
  CV recommendation, age, source, apply link, status actions, filters, and
  `Run scan now`.
- Job detail: job fields plus AI tabs for cover letter, interview prep, and
  chat. Hide the panel when `ai.enabled` is false.
- Settings/Sources: source toggles and Apify configuration.
- Settings/Credentials: masked fields, update, validate, Telegram send-hours,
  timezone.
- Settings/CV: upload/replace CV, show parsed text and structured JSON.

### 5.3 Data Access

- Reads use Firestore SDK live queries through TanStack Query wrappers.
- Privileged/heavy actions use `httpsCallable`.
- All reads and writes are scoped to `auth.currentUser.uid`.

---

## 6. Firebase Project and Deploy Config

- Firebase project ID: `job-radar-43817`.
- Hosting public directory: `web/dist`.
- Hosting SPA rewrite: all routes to `/index.html`.
- Functions source: `functions`.
- Rules: `firestore.rules` and `storage.rules`.
- Region: `europe-west1` unless changed before Phase 9.
- Enable in Firebase Console: Auth Email/Password, Auth Google, Firestore,
  Storage, and Blaze billing before production deploy.
- Deploy command after builds pass: `firebase deploy`.

---

## 7. Phase-by-phase Task List

### Phase 1: Scaffold and Move Legacy

Tasks:

1. Initialize git if needed.
2. Move the current Python/Flask app into `/legacy`.
3. Create `.firebaserc` for `job-radar-43817`.
4. Create or verify `firebase.json` for Hosting, Functions, Firestore, Storage,
   and emulators.
5. Scaffold `/web` with Vite React TypeScript.
6. Install frontend dependencies: Tailwind CSS, React Router, TanStack Query,
   Firebase JS SDK.
7. Scaffold `/functions` for Python Cloud Functions.
8. Add a hello callable function for emulator verification.
9. Commit the working scaffold.

Accept:

- `firebase emulators:start` can start the configured emulators.
- Vite dev server serves a blank React app.
- A hello callable returns from the emulator.

### Phase 2: Auth and Profile Skeleton

Tasks:

1. Implement `lib/firebase.ts`.
2. Implement `AuthProvider` and `ProtectedRoute`.
3. Implement Login page with Email/Password and Google.
4. Create `users/{uid}` skeleton with `onboarded: false` on first login.
5. Add Firestore and Storage rules from Section 3.

Accept:

- Sign up, sign in, and sign out work in emulator.
- `users/{uid}` appears after first login.
- Rules block cross-uid access in emulator tests.

### Phase 3: Backend Core Port

Tasks:

1. Implement `sources/base.py`.
2. Port no-key source fetchers to `sources/free.py`.
3. Port scoring to `core/scoring.py`, including explicit key mapping and
   `scoreBreakdown`.
4. Implement `core/store.py`.
5. Implement `pipeline.py`.
6. Implement `run_scan_now`.

Accept:

- With a seeded profile and no-key sources only, `run_scan_now` writes scored
  jobs to `users/{uid}/jobs`.
- A `runs` entry is written.
- Gathered/new counts look sane.

### Phase 4: Dashboard MVP

Tasks:

1. Build Dashboard with status tabs, job cards, status actions, filters, and
   `Run scan now`.
2. Implement TanStack Query hooks and live job list.

Accept:

- End-to-end in emulator: run scan, see jobs, move a job to Applied, counts
  update.

### Phase 5: Credentials and Apify Sources

Tasks:

1. Implement `secrets/{uid}` UI in Settings/Credentials.
2. Implement masked credential fields and validation.
3. Implement `validate_keys`.
4. Implement `sources/apify.py`, verified `DEFAULT_ACTORS`, and mappers for
   LinkedIn, Indeed, Wuzzuf, and Bayt.
5. Wire Apify sources into the registry and Settings/Sources.

Accept:

- With a real Apify token, enabling LinkedIn and running a scan returns mapped,
  scored jobs.
- Disabling a source excludes it.

### Phase 6: CV Upload and AI

Tasks:

1. Implement Settings/CV upload to Storage.
2. Implement `parse_cv`.
3. Implement `core/ai.py`.
4. Implement `ai_cover_letter`, `ai_interview_prep`, and `ai_chat`.
5. Implement JobDetail, AIPanel, and ChatBox.

Accept:

- Upload a CV, extract text, generate a cover letter grounded in it, and chat
  about a specific job.

### Phase 7: Telegram and Scheduling

Tasks:

1. Port Telegram digest formatting to `core/telegram.py`.
2. Implement `send_test_telegram`.
3. Implement `core/schedule.py`.
4. Implement `hourly_dispatch`.
5. Add Telegram send-hours and timezone controls.

Accept:

- Test Telegram message arrives.
- Forcing a matching scheduled hour in emulator produces a scan and a digest of
  only new jobs.

### Phase 8: Onboarding and Polish

Tasks:

1. Implement onboarding wizard.
2. Prefill Angular defaults from `config.example.yaml`.
3. Add empty states, loading/error toasts, key validation UX, and score
   breakdown tooltip.

Accept:

- A brand-new account can go from sign-up to configured to first scan with no
  manual Firestore editing.

### Phase 9: Deploy and Cleanup

Tasks:

1. Pin region and verify Blaze billing.
2. Build web and deploy hosting, functions, and rules.
3. Smoke test production with one real account.
4. Delete `/legacy`.
5. Update `README.md` for the new architecture.

Accept:

- Production URL works end-to-end.
- Scheduled function writes runs.
- Telegram digests arrive on schedule.

---

## 8. Improvements and Later Work

- Extra statuses, kanban, notes, and timeline.
- Email and optional FCM web push.
- Analytics page from `runs` and job statuses.
- Explainable scoring via `scoreBreakdown`.
- Saved cover-letter library and PDF export.
- CV variants per market.
- Apify cost guard.
- Source health and retries.
- Secret encryption with Cloud KMS.
- Arabic i18n and RTL support.
- Apply-assistant checklist.
- Multi-profile support by promoting `profile` to a subcollection.

---

## 9. Open Items to Confirm During Build

- Apify actor IDs: verify current public actors during Phase 5 and record them
  in `DEFAULT_ACTORS`.
- Blaze plan: required before production deploy.
- Bynara free models may rate-limit. Keep model selectable per user.
- Region: default plan uses `europe-west1`; change before Phase 9 if needed.
