# EventHub — Event Ticket Booking System

![CI](https://github.com/Sankar123-ai/event-ticket-booking-nestjs/actions/workflows/ci.yml/badge.svg)

A full-stack Event Ticket Booking System built test-first for the
Incubyte TDD Kata. Users register, browse and search upcoming
events, book tickets, and manage their bookings; admins manage
the event catalogue. The interesting part is not CRUD — it is
the booking rules: seats can never be oversold (even under
parallel load), prices are snapshotted at booking time, and
cancellation restores seats exactly once, only for the owner,
only before the event starts. Every rule is pinned by tests
written before the code that satisfies them.

## Overview

EventHub is a monorepo with a NestJS REST API (`/backend`) and a
React single-page app (`/frontend`), backed by PostgreSQL.
Authentication is JWT-based; the SPA stores the token in
`sessionStorage` and auto-logs-out on any 401. Admins get an
extra panel for creating, editing and deleting events and for
adding seats. Money is integer paise end-to-end in the backend
and database; the frontend converts to rupee display only at
the UI edge.

## Features

Mapped to the kata requirements:

- **Auth** — register and login with bcrypt-hashed passwords
  and JWTs; duplicate email rejected with 409; registration
  always creates a `USER` (admins come from the seed/env, never
  self-promotion); auth routes are rate-limited.
- **Events (JWT-protected)** — admin-only create/update/delete;
  unique `eventCode` enforced on create and update (409 on
  conflict, keeping an event's own code on update is fine);
  list returns upcoming events only, sorted by start time,
  paginated.
- **Search** — `GET /api/events/search` combines name/code text
  (`q`), venue, category, date range and price range
  (case-insensitive, all parameters optional and validated).
- **Booking** — `POST /api/events/:id/book` validates the
  ticket count (integer ≥ 1, never above seats available),
  rejects past events, decrements seats atomically inside a
  transaction, and stores the booking with the total price
  snapshotted at booking time.
- **Cancellation** — owner-only (403 otherwise), only before
  the event starts, never twice; restores seats atomically and
  stamps `cancelledAt`.
- **Add seats** — admin-only `POST /api/events/:id/add-seats`
  with a positive-integer check. `PUT` refuses to change
  `seatsAvailable` (400) so seats only move through bookings,
  cancellations and add-seats.
- **Frontend** — register/login forms with inline validation,
  dashboard grid with debounced search/filters, booking modal
  with quantity selector and live total, Book button disabled
  with a visible reason when sold out or started, My Bookings
  with cancellable-only Cancel actions and confirmation,
  admin panel, loading skeletons, toasts, protected routes,
  mobile-first responsive layout.
- **Platform** — Swagger/OpenAPI at `/api/docs`, uniform error
  envelope, helmet + CORS, env validation at startup, seed
  script with 15 realistic events, Dockerfiles + compose
  full-stack profile, GitHub Actions CI with a Postgres
  service container and coverage gates.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Backend framework | NestJS 11 + TypeScript 5.7 | Kata-allowed Node stack; module/DI/guard structure maps closely to Spring, which keeps the design explainable |
| Database | PostgreSQL 16 | Real relational DB with transactions — the oversell guard needs atomic conditional updates |
| ORM | Prisma 6 | Type-safe queries + migrations; raw SQL still available for the atomic seat update |
| Validation | zod via a custom Nest pipe | Schemas double as DTO types; one validation style everywhere |
| Auth | @nestjs/jwt + Passport JWT, bcrypt | Standard Nest auth; guards for authentication and roles |
| API docs | @nestjs/swagger | OpenAPI generated from decorators, UI at `/api/docs` |
| Hardening | helmet, @nestjs/throttler | Security headers; per-IP rate limiting on auth routes |
| Frontend | React 19 + Vite + TypeScript | Kata-required React SPA; fast dev/build |
| Styling | Tailwind CSS v4 | Utility styling with a consistent custom palette |
| Routing | React Router 7 | Protected + role-based routes |
| Backend tests | Jest + Supertest | Unit (fake repositories) + e2e against real test PostgreSQL |
| Frontend tests | Vitest + React Testing Library | Behaviour-level component tests, API mocked at one client module |
| CI | GitHub Actions | Lint, unit + e2e (Postgres service), frontend tests, builds, coverage gate |

## Architecture

```mermaid
flowchart LR
    subgraph SPA["React SPA (Vite)"]
        UI["Pages: Dashboard - My Bookings - Admin"]
        AC["api-client (single fetch module)"]
        UI --> AC
    end
    subgraph API["NestJS API - /api"]
        MW["helmet - CORS - throttler"]
        G["JwtAuthGuard + RolesGuard"]
        P["ZodValidationPipe"]
        C["Controllers (thin, HTTP only)"]
        S["Services (business rules)"]
        R["Repository interfaces (DI tokens)"]
        PR["Prisma repositories"]
        F["Global exception filter"]
        MW --> G --> P --> C --> S --> R --> PR
        F -.-> C
    end
    DB[("PostgreSQL 16")]
    AC -- "HTTPS + Bearer JWT" --> MW
    PR --> DB
```

Layering (≈ Spring's Controller → Service → Repository):
controllers translate HTTP to service calls and nothing more;
services own the business rules and depend on repository
*interfaces* injected via DI tokens (dependency inversion), so
unit tests substitute in-memory fakes; Prisma repositories are
the only code that touches SQL. A `Clock` provider is injected
wherever "now" matters, making past-event tests deterministic.
Rules that can be pure functions (`validateTicketCount`,
`isBookable`, `canCancel`) are pure functions.

## Design decisions

- **Money is integer paise.** `ticketPricePaise` and
  `totalPricePaise` are integers in the API and DB — floats
  never touch money. The SPA formats rupees only for display
  and converts filter inputs back to paise.
- **Oversell guard.** Booking runs in a DB transaction whose
  seat decrement is a conditional atomic update
  (`UPDATE … SET seats = seats - n WHERE id = ? AND seats >= n`);
  zero affected rows means the seats are gone → 409, nothing
  changes. A read-check-write sequence would race; this cannot.
  A concurrency e2e test fires many parallel bookings at real
  PostgreSQL and asserts seats never go negative.
- **Price snapshot.** A booking stores
  `totalPricePaise = ticketPricePaise × tickets` at booking
  time. Later admin price changes never rewrite history.
- **Delete policy.** Deleting an event returns 409 whenever
  ANY bookings exist for it: confirmed bookings give
  `EVENT_HAS_CONFIRMED_BOOKINGS`, and cancelled-only history
  gives `EVENT_HAS_BOOKING_HISTORY`. Only events with zero
  bookings can be deleted. Booking history — paid or
  cancelled — is a record users rely on, so it is preserved
  rather than cascaded away; the service checks booking counts
  up front, and the repository also maps a database
  foreign-key violation to the same 409, so deletion can never
  surface as a 500.
- **Seat-update policy.** `PUT /api/events/:id` rejects a
  `seatsAvailable` field with 400. Seats change only via
  add-seats, bookings and cancellations — one auditable path.
- **Status codes.** 400 = invalid input; 401 = missing/invalid
  token; 403 = authenticated but not allowed; 404 = not found;
  409 = well-formed request conflicting with current state
  (duplicate code/email, oversell, past event, double cancel,
  delete-with-bookings); 422 where domain validation applies.
  Every error uses `{ "error": { "code", "message", "details" } }`.
- **Admin provisioning.** Registration always creates `USER`.
  The admin is created by `npm run seed` from `ADMIN_EMAIL` /
  `ADMIN_PASSWORD` env vars. A `role` field on register would
  let anyone self-promote — a hole an interviewer should find
  closed.
- **JWT storage trade-off.** The SPA keeps the JWT in
  `sessionStorage`: simple, tab-scoped, cleared on tab close,
  but readable by any XSS payload. The stronger alternative is
  an httpOnly cookie, which then needs CSRF protection and
  complicates cross-origin deployment. For this kata's scope
  the sessionStorage choice is documented and deliberate; a
  production system handling payments should prefer httpOnly
  cookies + CSRF tokens. Auto-logout on 401 bounds the damage
  of an expired or revoked token either way.
- **Dates.** Stored and compared in UTC (ISO 8601 in the API);
  the SPA renders in the viewer's locale. "Past event" means
  `startsAt <= now` at booking/cancel time, via the injected
  Clock.
- **Pagination.** `page` (default 1) and `limit` (default 12,
  max 50). Out-of-range values are rejected with 400 rather
  than silently clamped — callers should learn their bug.
- **Search scope.** Search returns upcoming events only, like
  the list — the catalogue is for booking, and a past
  `dateFrom` clamps to now. All filters combine (AND);
  text matching is case-insensitive.
- **Why PostgreSQL, not SQLite.** The kata allows either, but
  the concurrency requirement (parallel bookings, atomic
  conditional update, real transactions under load) is exactly
  what PostgreSQL is for, and the e2e/concurrency suites run
  against it. SQLite serialises writers, which would hide the
  very race the design defends against.
- **Rate limiting.** Auth routes allow 10 attempts per IP per
  minute by default (`AUTH_THROTTLE_LIMIT` /
  `AUTH_THROTTLE_TTL_MS`), returning 429 in the same error
  envelope.

## Setup

### Prerequisites

- Node.js 22+ and npm
- Docker (for the compose paths) **or** a local PostgreSQL 16
- Git

### Option A — everything in Docker

```bash
git clone <your-repo-url> event-ticket-booking && cd event-ticket-booking
docker compose --profile full up --build
# SPA http://localhost:8080 · API http://localhost:4000/api/health
docker compose exec backend sh -c \
  "ADMIN_EMAIL=admin@eventhub.local ADMIN_PASSWORD=Admin@12345 \
   DEMO_USER_EMAIL=user@eventhub.local DEMO_USER_PASSWORD=User@12345 \
   npm run seed"
```

The backend container applies migrations on start.

> **Untested on the dev machine:** no Docker was available
> there, so `docker compose --profile full up --build` has
> never actually been run. The Dockerfiles' build-stage
> commands were verified directly; please treat the first
> compose run as a verification step, not a formality.

### Option B — databases in Docker, apps on the host

```bash
docker compose up -d   # db (:5432) + db-test (:5433) only

cd backend
cp .env.example .env
npm ci && npx prisma generate && npx prisma migrate deploy
npm run seed           # admin + demo user + 15 events (idempotent)
npm run start:dev      # API on :4000

cd ../frontend
cp .env.example .env.local
npm ci && npm run dev  # SPA on :5173
```

### Option C — local PostgreSQL, no Docker

Create two databases and a user, then point the env vars at
them (this is how the test suites were run during development):

```sql
CREATE USER eventhub WITH PASSWORD 'eventhub_local_dev' CREATEDB;
CREATE DATABASE event_booking OWNER eventhub;
CREATE DATABASE event_booking_test OWNER eventhub;
```

Then follow Option B from `cp .env.example .env`, adjusting
`DATABASE_URL` / `TEST_DATABASE_URL` ports if needed.

### Environment variables

Backend (`backend/.env`, template `backend/.env.example`):

| Variable | Required | Example (local-dev only) | Purpose |
|---|---|---|---|
| `DATABASE_URL` | yes | `postgresql://eventhub:eventhub_local_dev@localhost:5432/event_booking` | App database |
| `TEST_DATABASE_URL` | for e2e | `postgresql://eventhub:eventhub_local_dev@localhost:5433/event_booking_test` | E2E test database |
| `JWT_SECRET` | yes | `change-me-long-random-string` | JWT signing secret (≥16 chars; use `openssl rand -hex 32` outside local dev) |
| `JWT_EXPIRES_IN` | no (default `1d`) | `1d` | Token lifetime |
| `PORT` | no (default 4000) | `4000` | API port |
| `CORS_ORIGIN` | no (default `http://localhost:5173`) | `http://localhost:5173` | Allowed browser origin |
| `AUTH_THROTTLE_LIMIT` | no (default 10) | `10` | Auth attempts per IP per window |
| `AUTH_THROTTLE_TTL_MS` | no (default 60000) | `60000` | Throttle window (ms) |
| `ADMIN_EMAIL` | for seed | `admin@eventhub.local` | Seeded admin login |
| `ADMIN_PASSWORD` | for seed | `Admin@12345` | Seeded admin password (≥8 chars) |
| `ADMIN_NAME` | no | `EventHub Admin` | Seeded admin display name |
| `DEMO_USER_EMAIL` | no | `user@eventhub.local` | Seeded demo user |
| `DEMO_USER_PASSWORD` | no | `User@12345` | Seeded demo password |

Frontend (`frontend/.env.local`, template
`frontend/.env.example`):

| Variable | Required | Example | Purpose |
|---|---|---|---|
| `VITE_API_URL` | yes | `http://localhost:4000` | Backend origin only, **no `/api` suffix** — the client appends `/api` itself (baked in at build time) |

> The credentials above are **local-development seed defaults
> only**. The seed refuses to run without `ADMIN_EMAIL` /
> `ADMIN_PASSWORD` set explicitly, is idempotent (users upsert
> by email, events by `eventCode`), and never resets seats on
> events that already have bookings. Never use these values in
> production.

### Demo accounts (after seeding)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@eventhub.local` | `Admin@12345` |
| User | `user@eventhub.local` | `User@12345` |

The seed creates 15 events across all four categories,
including one past event, one sold-out event and one with only
2 seats left, so every UI state is reachable. Event dates are
relative to the seed run, so the catalogue never goes stale.

### API docs

Swagger UI: `http://localhost:4000/api/docs` · OpenAPI JSON:
`http://localhost:4000/api/docs-json` (use "Authorize" with a
login token to try protected routes).

## Tests & coverage

```bash
cd backend && npm test            # unit tests (Jest, fake repositories)
cd backend && npm run test:cov    # unit tests + coverage (thresholds enforced)
cd backend && npm run test:e2e    # e2e (Supertest, real test PostgreSQL)
cd backend && npm run test:e2e:cov
cd frontend && npm test           # Vitest + React Testing Library
cd frontend && npm run build      # typecheck + production build
cd backend && npm run lint && cd ../frontend && npm run lint
```

E2E suites run in band (`--runInBand`) because they share one
test database and truncate between suites.

## API reference

Base URL `/api`. All event/booking routes require
`Authorization: Bearer <token>`. Errors always use
`{ "error": { "code": "...", "message": "...", "details": [...] } }`.
Interactive version: [`/api/docs`](http://localhost:4000/api/docs).

| Method & path | Auth | Request | Success | Errors |
|---|---|---|---|---|
| `POST /auth/register` | public (throttled) | `{name, email, password}` (password ≥8) | 201 `{token, user}` | 400 validation · 409 duplicate email · 429 |
| `POST /auth/login` | public (throttled) | `{email, password}` | 200 `{token, user}` | 400 · 401 bad credentials · 429 |
| `GET /health` | public | — | 200 `{status:"ok"}` | — |
| `POST /events` | admin | `{eventCode, name, venue, category, startsAt, ticketPricePaise, seatsAvailable}` | 201 event | 400 · 401 · 403 · 409 duplicate code |
| `GET /events?page&limit` | user | `page`≥1 (1), `limit` 1–50 (12) | 200 `{data, total, page, limit}` upcoming only, `startsAt` asc | 400 bad pagination · 401 |
| `GET /events/search` | user | optional `q, venue, category, dateFrom, dateTo, minPrice, maxPrice, page, limit` (prices in paise) | 200 same shape as list | 400 invalid params · 401 |
| `PUT /events/:id` | admin | event fields; `seatsAvailable` forbidden | 200 event | 400 (incl. seats field) · 401 · 403 · 404 · 409 duplicate code |
| `DELETE /events/:id` | admin | — | 204 | 401 · 403 · 404 · 409 has bookings (confirmed or cancelled history) |
| `POST /events/:id/book` | user | `{tickets}` integer ≥1 | 201 booking (price snapshotted) | 400 invalid tickets · 401 · 404 · 409 oversell / already started |
| `POST /events/:id/add-seats` | admin | `{seats}` positive integer | 200 event | 400 · 401 · 403 · 404 |
| `GET /bookings/me` | user | — | 200 bookings with event summary, newest first | 401 |
| `POST /bookings/:id/cancel` | owner | — | 200 booking `CANCELLED` + `cancelledAt`, seats restored | 401 · 403 not owner · 404 · 409 already cancelled / event started |

`category` is one of `concert`, `conference`, `sports`,
`theatre`. `startsAt` is an ISO 8601 UTC datetime. User
objects never include `passwordHash`.

## Test report

Pre-submission review refresh (2026-12-11), run locally against PostgreSQL 16
(full outputs in [`docs/test-reports/`](docs/test-reports/)):

| Suite | Command | Result |
|---|---|---|
| Backend unit | `cd backend && npm run test:cov` | **126/126 passed** (10 suites) |
| Backend e2e (incl. concurrency) | `cd backend && npm run test:e2e:cov` | **74/74 passed** (10 suites) |
| Frontend | `cd frontend && npm test` | **67/67 passed** (12 files) |
| Backend service coverage (unit) | — | 97.43–100% statements; rules 100% |
| Backend coverage (e2e run) | — | 94.74% statements · 82.23% branches · 93.02% functions · 95.52% lines |

Details: [`backend-test-report.md`](docs/test-reports/backend-test-report.md),
[`backend-coverage.md`](docs/test-reports/backend-coverage.md),
[`frontend-test-report.md`](docs/test-reports/frontend-test-report.md),
and the Definition-of-Done audit in
[`dod-verification.md`](docs/test-reports/dod-verification.md).

## Screenshots

Captured from the real seeded app (script:
[`scripts/capture-screenshots.mjs`](scripts/capture-screenshots.mjs)).

**Login**
![Login](docs/screenshots/login.png)

**Dashboard (demo user)**
![Dashboard](docs/screenshots/dashboard.png)

**Search — category filter applied**
![Search](docs/screenshots/search.png)

**Booking modal — quantity 2 with live total**
![Booking modal](docs/screenshots/booking-modal.png)

**My Bookings — confirmed booking**
![My Bookings](docs/screenshots/my-bookings.png)

**Admin panel**
![Admin](docs/screenshots/admin.png)

**Mobile dashboard (390×844)**
![Mobile](docs/screenshots/mobile.png)

### Recapture checklist

To retake these yourself: seed first (demo accounts above),
start backend on :4000 and frontend on :5173, then either run
`node scripts/capture-screenshots.mjs` (needs Playwright
Chromium or `CHROMIUM_PATH`) or capture manually at
1440×900 (mobile: 390×844):

1. `login.png` — `/login`, logged out.
2. `dashboard.png` — log in as the demo user; dashboard with
   event cards visible.
3. `search.png` — set Category = concert; filtered grid
   (sold-out state visible).
4. `booking-modal.png` — Book on an available event, quantity
   set to 2, live total shown.
5. `my-bookings.png` — confirm that booking, open My Bookings
   showing it as Confirmed.
6. `admin.png` — log out, log in as admin, open the admin
   panel (create form + event list).
7. `mobile.png` — 390×844 viewport, demo-user dashboard
   scrolled to the event cards.

## Live demo

**Deploy pending** — no live URL yet; deployment needs the
repo owner's Render and Vercel accounts. Config is committed
(`render.yaml`, `frontend/vercel.json`, `frontend/netlify.toml`)
with step-by-step instructions in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md): push to GitHub →
Render Blueprint (API + managed Postgres, set `JWT_SECRET`,
`CORS_ORIGIN`, `ADMIN_*`, `DEMO_USER_*`) → Vercel import with
`VITE_API_URL=<backend-origin>` (no `/api` suffix) → update
`CORS_ORIGIN` to the frontend URL → verify `/api/health` →
seed production.

## My AI Usage

**Tools used:** two AI tools were used on this kata, in
different roles:

- **ChatGPT** — I used it while preparing and refining the
  detailed project brief and requirements: the stack choice,
  the strict per-behaviour TDD process, the decided policies
  (integer paise, seat-update and delete policies,
  admin provisioning, pagination rules) and the phase plan
  that I then handed to my coding assistant.
- **Muse (Muse Spark) via Muse** — the
  pair-programming assistant that implemented the project
  test-first in phases under my direction, from the brief
  above. Every commit made with its assistance carries a
  `Co-authored-by: Muse (Muse Spark) <AI@users.noreply.github.com>`
  trailer.

**Chat-history status (read this before assuming anything is
exported):** the complete, unedited chat histories from BOTH
tools are **not yet exported**. The `prompts/` folder is
prepared for them (`prompts/chatgpt/` and `prompts/muse/`,
see `prompts/README.md`), and I will place the complete
unedited history of every session with each tool there before
submitting. Nothing in this repository should be read as
claiming those exports already exist.

**How I used it, phase by phase:**

- *Brief & planning.* I prepared and refined the detailed
  brief with ChatGPT: the stack (NestJS + Prisma +
  PostgreSQL), the strict per-behaviour TDD process rules,
  integer paise, and the decided policies in the Design
  decisions section. That brief — not ad-hoc prompting — is
  what Muse then implemented against.
- *Bootstrap (Phase 1).* Muse scaffolded the monorepo from
  the brief. The Nest v12 CLI generated ESM-only packages
  with Vitest/Oxlint defaults that conflicted with my Jest +
  ESLint plan; Muse converted the scaffold to pinned Nest
  11.2 + TypeScript 5.7 with Jest/ts-jest and flat ESLint —
  a conversion I reviewed file by file because it changed
  every default the CLI had chosen.
- *Domain TDD (Phase 2).* Muse drafted failing tests from
  the business rules, then the minimum implementation to pass
  them, slice by slice: ticket-count validation, bookability,
  cancellation, event-code uniqueness, price snapshots. I
  reviewed assertions against the kata text and pushed for
  boundary cases the first drafts missed — booking exactly
  the remaining seats, updating an event while keeping its
  own code, inverted search ranges, price snapshot after an
  admin price change.
- *Persistence & HTTP (Phases 3–4).* Muse generated Prisma
  repositories, Passport/JWT wiring, guards, the zod
  validation pipe and the global exception filter against the
  e2e tests. The design decisions were specified up front and
  are documented above; the concurrency test against real
  PostgreSQL was written to prove the oversell guard, not to
  decorate it.
- *Frontend (Phase 5).* Muse generated components and RTL
  tests from the page/UX spec, with the API mocked at one
  client module. Tests came first for the disabled-button
  rules, modal quantity limits and the cancel flow.
- *Delivery & docs (Phases 6–7).* Muse drafted the seed,
  Dockerfiles, CI workflow and this README structure from the
  actual repository state; every number in the test report
  section is pasted from real runs.

**Where the AI was wrong, and how it was caught:**

- A draft of the add-seats path double-wrote the seat update;
  it was caught before commit by re-reading the diff against
  the single-write-path policy.
- One GREEN commit message claimed "lint-clean" while a shell
  pipe had masked 16 lint errors. The fix landed as a separate
  `refactor:` commit rather than an amend — the history shows
  the mistake and the correction, which is the honest record.
- The lost-race branch of the booking transaction (zero rows
  updated) was found by coverage analysis, not by the
  original design — coverage earned its keep there.
- `@nestjs/jwt` v12 and `@nestjs/swagger` v12 pulled ESM peer
  conflicts into a CommonJS Jest setup; both were pinned to
  v11 after the failures made the cause clear.
- E2E suites initially truncated each other's tables when run
  in parallel against one test database; the fix was
  `--runInBand`, found by watching suites fail only in
  combination.
- An early assumption about malformed JSON (that Nest would
  reject it before the filter) was wrong — it arrives as a
  400 with a parser message, now normalised into the standard
  error envelope and covered by a test.
- A money-formatting test caught `Number('') === 0` turning an
  empty price input into a ₹0 filter — exactly the kind of
  silent wrongness boundary tests exist for.
- A stale `tsbuildinfo` once made `nest build` emit an empty
  `dist/`; deleting the incremental cache fixed it, and the
  DoD fresh-clone check now guards against shipping that.
- My own pre-submission review of the finished project caught
  a real defect the phase tests had missed: deleting an event
  whose bookings were all cancelled fell through to a database
  foreign-key error and returned 500. The fix followed the
  same discipline — a failing e2e test on real PostgreSQL
  first (RED: 500 where 409 was expected), then the service
  guard plus a repository-level mapping of the FK violation
  to the same 409 (GREEN). It is also why the delete policy
  above now preserves cancelled booking history instead of
  allowing deletion.

**Reflection.** AI made the mechanical parts fast —
boilerplate, repetitive CRUD, test scaffolding — which moved
my effort to the parts that matter: the business rules, the
concurrency-safe seat reservation, and honest
red-green-refactor discipline. The pattern I trust after this
kata is that TDD is the accountability mechanism for AI
output: tests written from the spec caught defects that
reading the generated code did not (the masked lint errors,
the empty-string money bug, the lost-race branch). Where I
had to stay sharp was judgement — status-code semantics,
the delete policy, the admin-provisioning model, and knowing
which generated defaults to reject. I have reviewed the
decisions in this repository and am prepared to explain and
defend them in the interview.

## Submission notes

- Fresh repository created for this kata; first commit
  2026-12-10. Nothing was reused from earlier assessments.
- Verify everything with the commands in Tests & coverage;
  the Definition-of-Done audit (including a fresh-clone run)
  is recorded in
  [`docs/test-reports/dod-verification.md`](docs/test-reports/dod-verification.md).
- `prompts/` is prepared to hold the complete, unedited AI
  chat histories for this assessment — ChatGPT and Muse
  (Muse Spark) — and I will add those exports before
  submitting; they are not exported yet (see
  `prompts/README.md`).
- Known owner-supplied items still open: the complete
  unedited chat exports in `prompts/` (ChatGPT + Muse),
  the live deployment URLs, and a `docker compose --profile
  full up --build` confirmation on a Docker-enabled machine
  (images were authored and their build-stage commands
  verified directly; no Docker was available on the dev
  machine, so the Docker build itself is untested).
