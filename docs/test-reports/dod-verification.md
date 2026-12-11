# Definition-of-Done Verification

Run: 2026-12-11 (Phase 7). Every result below is from a real
command executed during this audit; commands are given so the
audit can be repeated.

## 1. Full suites green (working repo)

| Check | Command | Result |
|---|---|---|
| Backend unit + coverage | `cd backend && npm run test:cov` | 126/126 passed, thresholds met |
| Backend e2e + coverage | `cd backend && npm run test:e2e:cov` | 73/73 passed; 95.24% statements |
| Frontend tests | `cd frontend && npm test` | 67/67 passed (12 files) |
| Backend lint | `cd backend && npm run lint` | exit 0 |
| Backend build | `cd backend && npm run build` | exit 0 |
| Frontend lint | `cd frontend && npm run lint` | exit 0 |
| Frontend build | `cd frontend && npm run build` | exit 0 |

## 2. Fresh-clone simulation

A clean `git clone` of this repository was made outside the
working tree, then, with brand-new databases
(`event_booking_dod`, `event_booking_dod_test`):

1. `cd backend && npm ci` — 737 packages installed, exit 0.
2. `npx prisma generate` + `npx prisma migrate deploy` on the
   new app database — all migrations applied. (On the dev
   machine the Prisma engine binaries were reused from the
   existing install because the engine CDN is unreachable
   through the local proxy; on a normal network `prisma
   generate` downloads them itself.)
3. `npm run seed` — "Seed complete: 2 users, 15 events
   upserted."
4. `npx prisma migrate deploy` against the new test database
   (the e2e suites expect a migrated test DB; the first e2e
   attempt without this step failed with `relation "Booking"
   does not exist`, which is how this was caught and fixed).
5. `npm test` — 126/126 passed. `npm run test:e2e` —
   73/73 passed.
6. `cd ../frontend && npm ci` — 242 packages, exit 0.
   `npm test` — 67/67 passed. `npm run build` — exit 0.

Result: the committed repository installs, migrates, seeds
and passes every suite from a clean clone.

## 3. Git audit

- Total commits at audit time: 69 (70 including the commit
  that adds this file).
- Co-author trailer present on every commit:
  `git log --format=%B | grep -c 'Co-authored-by: Muse
  (Muse Spark) <AI@users.noreply.github.com>'` = 69/69 before
  this file's commit, which also carries it.
- Conventional-commit mix shows the red-green-refactor
  rhythm: 29 `test:`, 24 `feat:`, 3 `refactor:`, plus
  `chore:`/`docs:`/`ci:`/`fix:`/`style:`.
- First commit: 2026-12-10 (`chore: bootstrap NestJS and
  Vite monorepo`) — a fresh repository for this kata.

## 4. Secrets scan

- `git ls-files | grep -E '(^|/)\.env$'` — no tracked `.env`
  files. `.env.example` is tracked for both apps
  (`backend/.env.example`, `frontend/.env.example`).
- Tracked password literals are limited to (a) test fixtures
  in `*.spec.ts` / `test/*.e2e-spec.ts` (e.g. `User@12345`,
  `correct-horse-9` — throwaway credentials against local
  test databases), and (b) the documented local-dev seed
  defaults (`Admin@12345`, `User@12345`,
  `eventhub_local_dev`) in README/CI/`.env.example`, each
  labelled local-dev only. No production secrets, tokens or
  real credentials are committed. `JWT_SECRET` appears only
  as a placeholder in `.env.example` and a test-only value in
  the e2e setup.

## 5. README link check

All 15 relative links/paths referenced from `README.md`
resolve to existing files (screenshots, test reports,
`docs/DEPLOYMENT.md`, `scripts/capture-screenshots.mjs`).
The only external placeholder is the CI badge
`<GITHUB_OWNER>/<GITHUB_REPO>`, to be replaced after the
GitHub push.

## 6. Screenshots

Seven real PNGs in `docs/screenshots/` captured from the
seeded app via `scripts/capture-screenshots.mjs`:
login (81 KB), dashboard (228 KB), search (220 KB),
booking-modal (168 KB), my-bookings (96 KB), admin
(119 KB), mobile (125 KB) — all 1440×900 except mobile
(390×844 @2x). A recapture checklist is in the README.

## 7. Outstanding owner items (not verifiable here)

- `docker compose --profile full up --build` on a
  Docker-enabled machine (no Docker on the dev machine;
  image build-stage commands were verified directly).
- Live deployment (Render + Vercel) — config and steps in
  `docs/DEPLOYMENT.md`; needs the owner's accounts.
- CI badge owner/repo replacement after GitHub push.
- `prompts/` chat-history export by the owner (see
  `prompts/README.md`).
