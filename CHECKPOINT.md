# Job Radar Checkpoint

Created: 2026-06-26 12:14:11 +03:00

This checkpoint records the current implementation state before continuing the
phase-by-phase refactor from `REFACTOR_PLAN.md`.

## Current Status

- Working tree was clean when this checkpoint was created.
- Firebase project is `job-radar-43817`.
- Firestore database exists in `europe-west1`.
- Firestore rules have been deployed.
- Vite dev server target is `http://127.0.0.1:5173/`.
- Local Firebase web config lives in `web/.env` and is intentionally ignored.
- Do not commit user API keys or tokens. Any key pasted during debugging should
  be treated as exposed and rotated.
- Cloudinary is now the intended store for CV/PDF uploads. The free/Spark path
  uses an unsigned Cloudinary upload preset and browser-side CV parsing, so
  Firebase Functions and Firebase Storage are no longer required for Phase 6 CV
  upload acceptance.

## Completed Phases

### Phase 1: Scaffold and Move Legacy

Done.

- Legacy Flask/Python app moved under `legacy/`.
- Firebase project files created:
  - `.firebaserc`
  - `firebase.json`
  - `firestore.rules`
  - `storage.rules`
- React/Vite/TypeScript frontend scaffolded in `web/`.
- Python Firebase Functions scaffolded in `functions/`.
- Initial hello callable added.

### Phase 2: Auth and Profile Skeleton

Done.

- Firebase client setup added.
- Email/password and Google auth shell added.
- `AuthProvider` and protected routes added.
- First-login user profile skeleton writes to `users/{uid}`.
- Emulator connection is now opt-in with `VITE_USE_FIREBASE_EMULATORS=true`.
- Auth/profile loading errors are surfaced instead of leaving the app stuck on
  `Loading`.

### Phase 3: Backend Core Port

Done.

- No-key source fetchers ported.
- Scoring ported.
- Firestore store helpers added.
- Scan pipeline added.
- `run_scan_now` callable added.
- Emulator smoke test wrote jobs and runs successfully.

### Phase 4: Dashboard MVP

Done.

- Dashboard has status tabs/counts, filters, job cards, and status actions.
- `Run scan now` calls the backend callable.
- Live job query hooks added.
- Onboarding placeholder now has an `Open dashboard` action that marks the user
  as onboarded and routes to the dashboard.

## Recent Commits

```text
10c1e16 fix: allow onboarding to open dashboard
abf5fe8 fix: surface profile load failures
556a43f fix: clarify firebase auth errors
3dcfac6 fix: opt in to firebase emulators
95738f0 feat: build dashboard mvp
7bbb001 feat: port backend scan core
40a2cbb feat: add firebase auth shell
40e0667 chore: scaffold firebase refactor
```

## Known Issues / Notes

- Dashboard is an MVP. Full onboarding wizard is planned for Phase 8.
- Root `jobs.db` and `radar.log` may still exist locally because they were
  locked earlier, but they are ignored and legacy copies exist under `legacy/`.
- Firebase Storage rules exist locally, but Storage setup/deploy is still part
  of later phases.
- Functions have been emulator-tested, not production-deployed.
- Production deploy remains Phase 9.

## Next Phase

### Phase 5: Credentials and Apify Sources

Implementation started and the first pass is complete.

Tasks from the plan:

1. Implement `secrets/{uid}` UI in Settings/Credentials. Done.
2. Implement masked credential fields and validation. Done.
3. Implement `validate_keys`. Done.
4. Implement `functions/sources/apify.py`, verified `DEFAULT_ACTORS`, and
   mappers for LinkedIn, Indeed, Wuzzuf, and Bayt. Done.
5. Wire Apify sources into the registry and Settings/Sources. Done.

Verified default Apify actors:

- LinkedIn: `curious_coder/linkedin-jobs-scraper`
- Indeed: `borderline/indeed-scraper`
- Wuzzuf: `blackfalcondata/wuzzuf-scraper`
- Bayt: `blackfalcondata/bayt-scraper`

Local checks passed:

- `npm run build`
- `npm run lint` with one pre-existing Fast Refresh warning in
  `web/src/auth/AuthProvider.tsx`
- `python -m py_compile` for the touched backend modules
- Backend smoke for default actors, Apify input building, generic mapping, and
  missing-key validation

Acceptance:

- With a real Apify token, enabling LinkedIn and running a scan returns mapped,
  scored jobs.
- Disabling a source excludes it.

Acceptance still needs a real Apify token and either the Functions emulator or a
later deploy target.

### Phase 6: CV Upload and AI

Implementation started and the first pass is complete.

Tasks from the plan:

1. Implement Settings/CV upload to Cloudinary. Done.
2. Implement browser-side CV parsing. Done.
3. Keep backend `parse_cv` as a local/Blaze fallback. Done.
4. Implement `core/ai.py`. Done.
5. Implement `ai_cover_letter`, `ai_interview_prep`, and `ai_chat`. Done.
6. Implement JobDetail, AIPanel, and ChatBox. Done.

New backend files:

- `functions/core/ai.py`
- `functions/core/cv.py`

Updated backend behavior:

- The Spark/free UI extracts CV text in the browser from PDF, DOCX, TXT, or MD
  and writes `users/{uid}.cv.parsedText` directly to Firestore.
- Backend `parse_cv` remains available only for local emulator or future Blaze
  deployment.
- Extracted CV text is capped at 20,000 characters and saved to
  `users/{uid}.cv.parsedText`.
- If the user's AI settings are enabled and a Bynara key exists, `parse_cv`
  attempts to save compact structured CV JSON to `users/{uid}.cv.structured`.
- `ai_cover_letter`, `ai_interview_prep`, and `ai_chat` call the user's Bynara
  router key from `secrets/{uid}` and write outputs back under that user's job.
- Firebase Admin initializes with Storage bucket
  `job-radar-43817.firebasestorage.app` unless `FIREBASE_STORAGE_BUCKET` is set.

New frontend files:

- `web/src/pages/settings/CV.tsx`
- `web/src/pages/JobDetail.tsx`

Updated frontend behavior:

- Dashboard links to CV settings and per-job AI help.
- `/settings/cv` uploads the CV through a Cloudinary unsigned upload preset,
  saves Cloudinary metadata to Firestore, parses the local file in the browser,
  and displays parsed text plus structured data.
- `/jobs/:jobId` shows job details, generated cover letter, interview prep, and
  a per-job chat stream.

Local checks passed after Phase 6 first pass:

- `functions\venv\Scripts\python.exe -m py_compile functions\main.py functions\core\ai.py functions\core\cv.py functions\core\store.py`
- `npm run build`
- `npm run lint` with one pre-existing Fast Refresh warning in
  `web/src/auth/AuthProvider.tsx`

Local checks passed after Spark/no-pay CV update:

- `npm run build`
- `npm run lint` with the same pre-existing Fast Refresh warning in
  `web/src/auth/AuthProvider.tsx`

Spark/no-pay deploy:

- Cloudinary public env values verified in `web/.env`:
  - `VITE_CLOUDINARY_CLOUD_NAME=drabatqab`
  - `VITE_CLOUDINARY_UPLOAD_PRESET=job_radar_cvs`
- Ran `npm --prefix web run build`; passed.
- Ran `npm --prefix web run lint`; passed with the same pre-existing Fast
  Refresh warning in `web/src/auth/AuthProvider.tsx`.
- Ran `firebase deploy --only hosting,firestore:rules --project job-radar-43817`.
- Firebase CLI printed `Deploy complete!` and released Hosting URL
  `https://job-radar-43817.web.app`.
- The command returned exit code 1 due to a timeout after release completion.
  Debug log confirms Firestore rules release and Hosting release both completed.
- `https://job-radar-43817.web.app` returned HTTP 200.

Spark/no-pay CV upload fix:

- Fixed Firestore rejection when Cloudinary raw uploads omit optional metadata
  fields such as `format`.
- `saveCvMetadata` now removes `undefined` values before writing
  `cv.cloudinary` to Firestore.
- Ran `npm --prefix web run build`; passed.
- Ran `npm --prefix web run lint`; passed with the same pre-existing Fast
  Refresh warning in `web/src/auth/AuthProvider.tsx`.
- Ran `firebase deploy --only hosting --project job-radar-43817`; passed and
  released Hosting URL `https://job-radar-43817.web.app`.

Acceptance still needs a Cloudinary unsigned upload preset named
`job_radar_cvs`, a real uploaded CV, and a valid Bynara key in
`secrets/{uid}` for AI features.

The Cloudinary API secret was pasted in chat and should still be treated as
exposed. It is no longer needed for the Spark/free CV upload path; rotate it in
Cloudinary.

Storage deploy attempt:

- `firebase deploy --only storage --project job-radar-43817` failed because
  Firebase Storage has not been set up for the project yet.
- Next manual Firebase Console action: open
  `https://console.firebase.google.com/project/job-radar-43817/storage` and
  click `Get Started`, then redeploy Storage rules. This is no longer blocking
  CV uploads because CVs now use Cloudinary.

### Phase 7: Telegram and Scheduling

Implementation started and the first pass is complete.

Tasks from the plan:

1. Port Telegram digest formatting to `core/telegram.py`. Done.
2. Implement `send_test_telegram`. Done.
3. Implement `core/schedule.py`. Done.
4. Implement `hourly_dispatch`. Done for emulator/future Blaze.
5. Add Telegram send-hours and timezone controls. Done.

New backend files:

- `functions/core/telegram.py`
- `functions/core/schedule.py`

Updated backend behavior:

- `send_test_telegram` reads the user's Telegram bot token from `secrets/{uid}`
  and chat ID from `users/{uid}.alerts.telegram.chatId`.
- `hourly_dispatch` pages through users, runs scheduled scans, checks each
  user's timezone/send hours, sends a Telegram digest for new jobs, and updates
  `alerts.telegram.lastSentAt`.
- The implementation is not deployed on Firebase Spark because scheduled
  Firebase Functions require Blaze.

Updated frontend behavior:

- Settings/Credentials now saves Telegram chat ID, Telegram enablement,
  send-hours, timezone, and AI model/enabled state.
- Settings/Credentials has a Test Telegram button that calls
  `send_test_telegram` in emulator/future Blaze.

Local checks passed:

- `functions\venv\Scripts\python.exe -m py_compile functions\main.py functions\core\telegram.py functions\core\schedule.py functions\core\store.py`
- `npm --prefix web run build`
- `npm --prefix web run lint` with the same pre-existing Fast Refresh warning in
  `web/src/auth/AuthProvider.tsx`

Acceptance still needs emulator/future-Blaze verification with a real Telegram
bot token and chat ID. Spark production scheduling still needs a free worker
provider such as GitHub Actions cron or Cloudflare Cron.

### Phase 8: Onboarding and Polish

Implementation started and the first pass is complete.

Tasks from the plan:

1. Implement onboarding wizard. Done.
2. Prefill Angular defaults from `config.example.yaml` equivalent defaults.
   Done via shared `defaultProfile`.
3. Add empty states, loading/error polish, key validation UX, and score
   breakdown tooltip. First pass done.

New frontend files:

- `web/src/pages/settings/Profile.tsx`

Updated frontend behavior:

- `/onboarding` is now a multi-step wizard for profile, credentials, alerts,
  AI model, source toggles, and finish.
- `/settings/profile` lets an onboarded user edit the matching profile,
  timezone, work style, markets, skills, search queries, and exclusions.
- Dashboard now links to Profile settings.
- Dashboard score badges expose a score-breakdown tooltip.

Local checks passed:

- `npm --prefix web run build`
- `npm --prefix web run lint` with the same pre-existing Fast Refresh warning in
  `web/src/auth/AuthProvider.tsx`

Acceptance still needs browser smoke testing with a brand-new account. First
scan still requires the Functions emulator or a later Spark-compatible scan
runner.

### Phase 9: Spark Deploy and Documentation

Implementation started and the first pass is complete.

Tasks from the adapted plan:

1. Pin/document Spark production mode and future-Blaze Functions. Done.
2. Build web and deploy Hosting plus Firestore rules only. Done.
3. Smoke test production URL. Done at HTTP level.
4. Keep `/legacy` until full production path is smoke-tested. Done.
5. Update `README.md` for the Spark architecture and deploy commands. Done.

Updated files:

- `README.md`
- `REFACTOR_PLAN.md`
- `web/.env.example`

Updated behavior/docs:

- README now documents the no-pay deploy command:
  `firebase deploy --only hosting,firestore:rules --project job-radar-43817`.
- README explicitly says not to deploy Functions on Spark.
- README includes Cloudinary preset setup, smoke test steps, production URL,
  security notes, and emulator/future-Blaze limitations.
- `web/.env.example` now uses
  `VITE_FIREBASE_STORAGE_BUCKET=job-radar-43817.firebasestorage.app`.

Local checks passed:

- `npm --prefix web run build`
- `npm --prefix web run lint` with the same pre-existing Fast Refresh warning in
  `web/src/auth/AuthProvider.tsx`
- `functions\venv\Scripts\python.exe -m py_compile functions\main.py functions\core\telegram.py functions\core\schedule.py functions\core\store.py`

### Phase 10: Spark Manual Scan Runner

Implementation started and the first pass is complete.

Tasks from the new no-pay plan:

1. Implement browser-side Apify manual scan runner. Done.
2. Port canonical job mapping and heuristic scoring to TypeScript. Done.
3. Write scan runs and new jobs directly to Firestore. Done.
4. Keep callable scan as emulator/future-Blaze fallback only. Done by switching
   the production dashboard to the browser runner.
5. Show clear production messages when token/source setup is missing. Done.

New frontend files:

- `web/src/lib/clientScan.ts`
- `web/src/lib/scoring.ts`

Updated frontend behavior:

- Dashboard `Run scan now` no longer calls Firebase Functions in production.
- The browser runner reads the user's Apify token from `secrets/{uid}`.
- Enabled Apify sources run independently.
- Source errors are recorded under `users/{uid}/runs/{runId}.sourceErrors`.
- New scored jobs are written under `users/{uid}/jobs/{jobId}`.
- Duplicate jobs are skipped by checking existing job documents.

Acceptance still needs a real browser smoke test with a valid Apify token and at
least one enabled Apify source. Free/no-key sources still require a later worker
or browser-compatible implementation.

Spark deploy after Phase 9/10:

- Ran `firebase deploy --only hosting,firestore:rules --project job-radar-43817`.
- Firestore rules compiled and released.
- Hosting release completed.
- `https://job-radar-43817.web.app` returned HTTP 200.

## GitHub Actions Telegram Dispatcher

Implemented a no-Blaze/no-Firebase-Functions Telegram dispatcher using GitHub
Actions cron.

New files:

- `.github/workflows/hourly-dispatch.yml`
- `functions/scripts/hourly_dispatch.py`

Behavior:

- Runs from GitHub Actions, not Firebase Functions.
- Uses `workflow_dispatch` for manual test runs.
- Uses cron `7 * * * *`, so GitHub attempts to run it once per hour at minute 7
  in UTC. Each user still respects their own `timezone` and
  `alerts.telegram.sendHours`.
- The GitHub Actions job has `timeout-minutes: 2`.
- Logs include dispatcher start time, Firestore project ID, loaded per-user
  config, AI skipped reason, skip reasons, jobs found, Telegram send result,
  user errors, and final totals.
- The dispatcher does not run AI calls and does not need Bynara/OpenAI keys.
- The dispatcher does not scan external job sites. It only looks for existing
  Firestore jobs that have not been sent yet.
- Reuses Phase 7 `core.telegram.format_digest`, `core.telegram.send_message`,
  and `core.schedule.telegram_due`.

GitHub secrets to add in
`https://github.com/AbdelrahmanSaeed146/Job-Radar/settings/secrets/actions`:

1. `FIREBASE_SERVICE_ACCOUNT_JSON`
   - Full Firebase service account JSON.
   - Needs Firestore read/write access for project `job-radar-43817`.
   - The script reads `users/{uid}`, `users/{uid}/jobs`, and writes
     `users/{uid}/dispatchState/telegram`.
2. `TELEGRAM_BOT_TOKEN`
   - Telegram bot token from BotFather.
   - The workflow uses this single bot token and each user supplies their own
     Telegram chat ID in the app.

AI/API keys:

- No AI/API key is needed for this dispatcher.
- No Bynara key is read by the GitHub Actions job.
- No Apify token is read by the GitHub Actions job.

Manual workflow run:

1. Open `https://github.com/AbdelrahmanSaeed146/Job-Radar/actions`.
2. Select `Hourly Telegram Dispatch`.
3. Click `Run workflow`.
4. Leave `force_send=false` to respect user send hours.
5. Set `force_send=true` only for a manual delivery test outside the configured
   send hours.

Cron schedule:

- Workflow cron is `7 * * * *`.
- GitHub runs schedules in UTC.
- The dispatcher checks each user's `timezone` and
  `alerts.telegram.sendHours` before sending unless `force_send=true`.

Dispatcher state:

- Stored per user at `users/{uid}/dispatchState/telegram`.
- Fields written:
  - `last_run_at`
  - `last_seen_job_id`
  - `last_seen_first_seen_at`
  - `last_sent_count`
  - `last_error`
  - `last_error_at` when Telegram send fails
  - `updated_at`
- Cursor advancement happens only after a successful Telegram send, so repeated
  runs should not resend the same jobs.

How to verify Telegram delivery:

1. Confirm the target user has `alerts.telegram.enabled=true`.
2. Confirm the target user has `alerts.telegram.chatId` set in Credentials.
3. Confirm there is at least one `new` job under `users/{uid}/jobs` with a
   `firstSeen` timestamp newer than
   `users/{uid}/dispatchState/telegram.last_seen_first_seen_at`.
4. Manually run the workflow with `force_send=true`.
5. Check the GitHub Actions logs for `telegram_send_result uid=... ok=True`.
6. Confirm the Telegram chat receives the digest.
7. Confirm Firestore updates
   `users/{uid}/dispatchState/telegram.last_seen_job_id` and
   `last_seen_first_seen_at`.

Local verification after implementation:

- Ran `functions\venv\Scripts\python.exe -m py_compile functions\scripts\hourly_dispatch.py functions\core\telegram.py functions\core\schedule.py`; passed.
- Ran `functions\venv\Scripts\python.exe functions\scripts\hourly_dispatch.py`
  without GitHub secrets; exited safely with
  `skipped reason=missing_github_secret secret=TELEGRAM_BOT_TOKEN`.
- Frontend files were not touched for this dispatcher change, so web
  build/lint were not rerun for this specific step.
- Firebase Functions were not deployed.

## Spark Hotfix: Remove Production Function Calls

Fixed after the deployed Credentials page attempted to call
`https://europe-west1-job-radar-43817.cloudfunctions.net/send_test_telegram`.

- Settings/Credentials no longer imports or calls `send_test_telegram`.
- `Validate keys` was changed to a local `Check setup` validation so it does not
  call `validate_keys`.
- Telegram testing now opens the GitHub Actions workflow
  `Hourly Telegram Dispatch`; manual testing should use `force_send=true`.
- Job detail AI buttons no longer call Firebase Functions in production and now
  show a clear Spark/no-pay unavailable message.
- Ran `npm --prefix web run build`; passed.
- Ran `npm --prefix web run lint`; passed with warnings only.
- Ran `firebase deploy --only hosting --project job-radar-43817`; passed.
- `firebase functions:list --project job-radar-43817` still reports
  `No functions found in project job-radar-43817`.
- `https://job-radar-43817.web.app` returned HTTP 200.

## User Requirements Confirmed In Plan

- Each Firebase Auth user has a personal profile.
- Each profile stores job description, search instructions, notes, skills, and
  work style preferences.
- Each profile can enable or disable job websites.
- LinkedIn, Indeed, Wuzzuf, Bayt, and similar websites will be added through
  Apify sources.
- Apify is bring-your-own-token per user, not one shared platform account.
- Each user can upload a CV.
- Each user can configure their own Bynara router key and AI model.
- Per-job AI help/chat is planned.
- Each user can configure Telegram credentials and send times.

## Resume Command Hints

Check repo state:

```powershell
git status --short
```

Check current phase:

```powershell
Get-Content -Raw REFACTOR_PLAN.md
Get-Content -Raw CHECKPOINT.md
```

Restart Vite dev server if needed:

```powershell
Set-Location C:\Users\Administrator\Downloads\job-radar-main\job-radar-main\web
npm run dev -- --host 127.0.0.1
```
