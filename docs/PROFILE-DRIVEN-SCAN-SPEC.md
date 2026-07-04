# Profile-Driven Scan — Spec (Ahmed, 2026-07-04)

Make Job-Radar fully profile-driven: the user uploads a CV → profile autofills → **every profile word drives the scrapers**. Change country Egypt→USA/KSA or job title → the next scan searches exactly that. No hardcoded Angular/Egypt anywhere. Work on branch `profile-driven-scan` (from `main`). NEVER commit to `main`. Commit granularly.

## The bugs being fixed (verified)
1. `web/src/auth/profile.ts` — `defaultProfile` hardcodes Ahmed's Angular profile (headline, 22 skills, `mustHaveAny:['angular']`, Angular searchQueries) for EVERY new user via `ensureUserProfile`.
2. `web/src/lib/clientScan.ts:163-174` — `buildActorInput` uses profile `searchQueries[0]` ONLY if the source input has no keyword key — but every default Apify source ships `input:{keyword:'angular', location:'Egypt'}` (`profile.ts:104-135`), so **profile edits never reach the scrapers**. Only 1 query used; profile location doesn't exist at all.
3. `web/src/lib/scoring.ts` — 'angular' literals (+25 title, +20 clean-title, OTHER_STACK penalty list, hardcoded `/\bjava\b/` drop, `hybridEgypt`+EGYPT-region workstyle, senior-biased bonuses). A React or accountant user gets Angular-biased scoring no matter their profile.
4. `web/src/lib/cvParser.ts` extracts raw text only; nothing ever fills `cv.structured` or the profile (the `parse_cv` callable in `api.ts` targets undeployed Cloud Functions — dead path; everything must run browser-side).

## A. Neutral defaults + profile model (`web/src/auth/profile.ts`, types in `queries.ts`)
- `defaultProfile` becomes NEUTRAL: empty headline/skills/searchQueries/mustHaveAny/excludeStacks; `excludeTerms: []`; `seniority: 'senior'` → keep but unused until set; `maxAgeDays: 7`.
- Add `targetCountries: string[]` (default `['Egypt']`). This is the location the user changes to USA/KSA/etc.
- Generalize `workStyle` → `{ remote: true, hybrid: true, onsite: false }`. Hybrid/onsite jobs are acceptable only when the job location matches a `targetCountries` entry.
- Add a shared `normalizeProfile(userDoc)` helper (used by scan, scoring, Profile page): upgrades old docs in memory — `hybridEgypt:true` → `hybrid:true` + ensure 'Egypt' in targetCountries; missing targetCountries → `['Egypt']`. No migration scripts; saving the Profile form persists the new shape.
- Profile settings UI (`pages/settings/Profile.tsx`): add Target countries chip-input (same TagInput pattern as skills) + the new workStyle checkboxes. Everything already editable stays.

## B. Profile always drives actor inputs (`web/src/lib/clientScan.ts`)
Replace `buildActorInput` with per-source builders in a new `web/src/lib/actorInputs.ts`. **Precedence inverted: profile-derived fields ALWAYS overwrite same-name keys from `source.input`** (source.input remains only for extra actor tuning like rows).

Inputs come from `profile.searchQueries` (fallback: derive from headline + top skills; if still empty → throw friendly error "Add job titles to your profile or upload your CV first — the scan searches whatever your profile says.") and `profile.targetCountries`.

Combo cap: max 3 actor runs per source per scan (queries × countries, first-listed win), `rows`/`maxItems` default 50. Keep per-source try/catch as today.

**Copy proven input shapes from the legacy app — read `legacy/sources.py` and `legacy/config.example.yaml` in this repo, and `/home/ahmed/job-radar/sources.py` + `/home/ahmed/job-radar/config.example.yaml` (Ahmed's live version, has the working LinkedIn-posts integration and actor gotchas).** Known facts from production use:
- `curious_coder/linkedin-jobs-scraper`: takes LinkedIn search URLs (`https://www.linkedin.com/jobs/search/?keywords=<q>&location=<country>`), count ≥10.
- `borderline/indeed-scraper`: query + 2-letter country code — add a small country→code map (Egypt eg, Saudi Arabia/KSA sa, UAE ae, USA us, UK gb, Germany de, Canada ca, Qatar qa, Kuwait kw, …fallback: omit country).
- Wuzzuf is EGYPT-ONLY: if targetCountries lacks Egypt, skip with `sourceErrors.wuzzuf = 'Wuzzuf is Egypt-only — skipped for your target countries.'` Legacy gotcha: the shahidirfan actor needs `startUrl` (keyword mode returns a no_results sentinel) — check which actor id is configured and build input accordingly.
- `blackfalcondata/bayt-scraper`: query + location; maxItems ≥12 (start-fee auto-abort gotcha).
- **NEW source `linkedinPosts`** — Ahmed's #1 real channel: actor `harvestapi/linkedin-post-search`, queries like `hiring <searchQuery>`, cap ≥6 items (min-charge). Map post → RawJob: title = detected role line or the query, company = author name, url = post url, description = full post text, posted = post date. Filter posts lightly before scoring: must contain a hiring-intent word (hiring/we're looking/vacancy/وظيفة/مطلوب) AND ≥1 searchQuery term; drop job-seeker noise ("open to work", "any leads", career-coach advice). Port a LIGHT version of `relevant_post` from `/home/ahmed/job-radar/score.py`.

## C. Profile-driven scoring (`web/src/lib/scoring.ts`)
- `relevant()`: mustHave fallback chain = `mustHaveAny` → terms from `searchQueries` → accept-all (score sorts). Delete the `['angular']` literal and the hardcoded `\bjava\b` drop (excludeStacks covers it).
- `scoreJob()`: primary-term bonuses keyed on the mustHave chain above (term in title +25, in body +10, title free of any `excludeStacks` term +20). Replace the FE-title bonus with: any searchQuery word in title +12. Seniority: bonus when title seniority MATCHES `profile.seniority`, penalty when it names the opposite end (junior user is not penalized for junior roles).
- `passesWorkstyle()`: remote ok if workStyle.remote; hybrid/onsite ok if the respective flag is on AND job location matches a targetCountry (keep GULF/EGYPT keyword lists, add plain country-name matching for others, e.g. 'united states'/'usa', 'saudi').
- Keep `pickCv` Egypt/Gulf/International as-is (matches Ahmed's 3 CVs); unknown regions → International.

## D. CV → profile autofill (new `web/src/lib/cvExtract.ts` + `pages/settings/CV.tsx` + `pages/Onboarding.tsx`)
After `extractCvText`: `extractProfileFromCv(text, opts)` → `{ headline?, skills[], seniority?, searchQueries[], targetCountries[] }`.
1. **Deterministic baseline (always runs, must be good):** skills dictionary (~200 terms across web/mobile/backend/data/devops/design/PM/finance families — NOT just front-end), role-title detection (top lines + `X (Developer|Engineer|Designer|Manager|Analyst|Accountant|…)` patterns), seniority keywords, country/city detection (Cairo→Egypt, Riyadh/Jeddah→Saudi Arabia, Dubai→UAE, etc.), searchQueries derived from detected titles.
2. **Optional AI pass:** add `aiBaseUrl` + `aiApiKey` to secrets (Credentials page fields; OpenAI-compatible `/chat/completions`, browser fetch, model from existing `ai.model` setting). Prompt returns strict JSON for the same shape. On ANY failure (CORS/auth/network/bad JSON) fall back silently to the deterministic result and note the method used in the UI.
3. **UI:** after upload+parse show an editable "Detected from your CV" review panel → "Apply to profile" merges into profile (user-confirmed, not silent) and saves the extraction to `cv.structured`. Add the same flow as an Onboarding step so a new user's first scan is already personalized. Ensure the Dashboard scan reads the FRESH user doc each run (verify the `runClientScan` caller).

## E. Sources defaults + UI (`profile.ts` defaults + `pages/settings/Sources.tsx`)
- Default-enabled: `linkedin`, `linkedinPosts`, `wuzzuf`, `indeed` (kind 'apify'); `bayt` present but off. Strip all static `keyword`/`location` from default `input` (profile provides them); keep `rows`.
- UI order: Apify sources first under a "Primary sources" heading; the 6 free feeds under "Extra remote boards" with an honest note: "Not wired into the browser scan yet — kept for a future server mode." (Do NOT build browser fetchers for them.)

## F. Quality gates
- Add vitest (devDependency) + `"test": "vitest run"`. Tests for: actor-input builders (profile overrides static input; country code map; wuzzuf skip; 3-combo cap), `extractProfileFromCv` on 3 inline sample CV texts (Angular dev, React dev, **accountant** — proving non-software profiles work), scoring (React-profile user: react in title scores high, no angular bias), normalizeProfile migration.
- `npm run build` (tsc -b + vite) and `npm run lint` (oxlint) must pass. Repo style: no semicolons, single quotes, minimal comments (only non-obvious WHY, one-liners).

## Non-goals
Deploying Cloud Functions, Telegram changes, free-feed browser fetchers, auto-apply, touching `legacy/`, `functions/`, or the dead AI cover-letter/chat UI stubs.
