# Job Radar

Multi-tenant job search dashboard built with Firebase Auth, Firestore, Firebase
Hosting, React, and Vite.

The current production path is Firebase Spark/no-pay:

- Firebase Hosting for the web app
- Firebase Auth for email/password and Google sign-in
- Firestore for users, settings, secrets, jobs, runs, and chat
- Cloudinary unsigned upload preset for CV files
- Browser-side CV text parsing
- Browser-side manual Apify scan runner for enabled Apify sources

Firebase Functions code exists for local emulator work and future Blaze only.
Do not deploy Functions while staying on Spark.

## Production URL

https://job-radar-43817.web.app

## Project

| Area | Value |
|---|---|
| Firebase project | `job-radar-43817` |
| Hosting public dir | `web/dist` |
| Frontend | React + Vite + TypeScript + Tailwind |
| Database | Cloud Firestore |
| Region for callable/emulator Functions | `europe-west1` |
| CV storage | Cloudinary unsigned preset |

## Prerequisites

- Node.js and npm
- Firebase CLI authenticated to `job-radar-43817`
- Firebase Auth enabled for Email/Password and Google
- Firestore enabled
- Cloudinary unsigned upload preset named `job_radar_cvs`

Cloudinary preset settings:

```text
Signing mode: Unsigned
Folder: job-radar/cvs
Allowed formats: pdf,docx,txt,md
Max file size: 10 MB
```

## Environment

Create `web/.env` from `web/.env.example` and fill the public Firebase web app
values:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=job-radar-43817.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=job-radar-43817
VITE_FIREBASE_STORAGE_BUCKET=job-radar-43817.firebasestorage.app
VITE_FIREBASE_APP_ID=...
VITE_USE_FIREBASE_EMULATORS=false
VITE_CLOUDINARY_CLOUD_NAME=drabatqab
VITE_CLOUDINARY_UPLOAD_PRESET=job_radar_cvs
```

Do not put Cloudinary API secrets, Bynara keys, Apify tokens, or Telegram bot
tokens in repo files. User keys are entered in the app and stored per Firebase
user.

## Development

Install frontend dependencies:

```powershell
npm --prefix web install
```

Run the web app:

```powershell
npm --prefix web run dev -- --host 127.0.0.1
```

Build and lint:

```powershell
npm --prefix web run build
npm --prefix web run lint
```

Compile Python Functions code locally:

```powershell
functions\venv\Scripts\python.exe -m py_compile functions\main.py functions\core\*.py
```

## Deploy: Spark/No-pay

Build first:

```powershell
npm --prefix web run build
```

Deploy Hosting and Firestore rules only:

```powershell
firebase deploy --only hosting,firestore:rules --project job-radar-43817
```

For a frontend-only hotfix:

```powershell
firebase deploy --only hosting --project job-radar-43817
```

Do not run:

```powershell
firebase deploy --only functions --project job-radar-43817
```

Firebase Functions require Blaze because Cloud Build and Artifact Registry must
be enabled.

## What Works On Spark Production

- Sign up, sign in, sign out
- User profile creation and onboarding wizard
- Profile, sources, credentials, AI, Telegram schedule settings
- CV upload to Cloudinary and browser-side PDF/DOCX/TXT/MD parsing
- Dashboard job list and status changes
- Manual scan for enabled Apify sources using the user's own Apify token

## Emulator/Future-Blaze Features

These features have backend code but are not deployed on Spark:

- Callable `run_scan_now`
- Callable Bynara AI cover letter/interview/chat
- Callable Telegram test
- Scheduled `hourly_dispatch`

The no-pay replacement for scheduled scans should be a later Cloudflare Cron
Worker or GitHub Actions cron runner.

## No-pay Telegram Dispatcher

The repository includes `.github/workflows/hourly-dispatch.yml`, which runs
`functions/scripts/hourly_dispatch.py` on GitHub Actions cron. It does not deploy
or call Firebase Functions.

Required GitHub repository secrets:

| Secret | Description |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Full Firebase service account JSON with Firestore read/write access. |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token used to send digests to each user's configured chat ID. |

No AI/API key is required for this dispatcher. It only sends existing jobs that
were already written to Firestore.

## Smoke Test

1. Open https://job-radar-43817.web.app.
2. Create or sign into a Firebase Auth user.
3. Complete onboarding.
4. Add an Apify token in Credentials.
5. Enable at least one Apify source in Sources.
6. Upload a PDF/DOCX/TXT/MD CV under 10 MB in CV settings.
7. Click `Run scan now` on the dashboard.
8. Confirm jobs appear and status changes save.

## Security Notes

- Firebase API keys are public identifiers, but service secrets are not.
- Rotate any Cloudinary, Bynara, Apify, or Telegram secret pasted into chat or
  terminal history.
- Firestore rules currently allow each authenticated user to read/write only
  their own `users/{uid}` and `secrets/{uid}` documents.

## Plans And Checkpoints

- `REFACTOR_PLAN.md` is the prescriptive implementation plan.
- `CHECKPOINT.md` records completed phase work and remaining limitations.
- `legacy/` remains for reference until a full production path is smoke-tested.
