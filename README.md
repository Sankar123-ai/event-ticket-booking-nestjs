# EventHub — Event Ticket Booking System

<!-- TODO(Phase 7): replace the CI badge placeholder below with the
     real badge URL once the GitHub repository exists. -->
![CI](https://github.com/OWNER/event-ticket-booking/actions/workflows/ci.yml/badge.svg)

A full-stack Event Ticket Booking System built test-first for the
Incubyte TDD Kata: users browse upcoming events, book tickets, and
manage their bookings; admins manage the event catalogue.

## Overview

TODO(Phase 7): project explanation, user flows, and what makes
the booking rules interesting (oversell protection, price
snapshots, cancellation semantics).

## Features

TODO(Phase 7): feature list mapped to the kata requirements.

## Tech stack

- Backend: Node.js, TypeScript, NestJS, Prisma ORM, PostgreSQL,
  zod validation, bcrypt, JWT (Passport), Swagger/OpenAPI
- Frontend: React, TypeScript, Vite, Tailwind CSS, React Router
- Testing: Jest + Supertest (backend), Vitest + React Testing
  Library (frontend), GitHub Actions CI

TODO(Phase 7): expand with versions and why each was chosen.

## Architecture

TODO(Phase 7): Mermaid architecture diagram (SPA → NestJS modules
→ Prisma → PostgreSQL) and the Controller → Service → Repository
layering explanation.

```mermaid
flowchart LR
    SPA[React SPA] --> API[NestJS API]
    API --> DB[(PostgreSQL)]
```

## Design decisions

TODO(Phase 7): document the decided policies — integer paise for
money, delete-with-confirmed-bookings returns 409, seats change
only via add-seats/bookings, transactional oversell guard,
sessionStorage JWT trade-off vs httpOnly cookies, UTC dates.

## Setup

Option A — everything in Docker:

```bash
docker compose --profile full up --build
# SPA http://localhost:8080 · API http://localhost:4000/api/health
docker compose exec backend sh -c \
  "ADMIN_EMAIL=admin@eventhub.local ADMIN_PASSWORD='Admin@12345' node dist-seed/seed.js"
```

Option B — databases in Docker, apps on the host:

```bash
docker compose up -d   # db + db-test only

cd backend
cp .env.example .env
npm ci && npx prisma generate && npx prisma migrate deploy
npm run seed           # admin + demo user + 15 events (idempotent)
npm run start:dev      # API on :4000

cd ../frontend
npm ci && npm run dev  # SPA on :5173
```

Environment variables are documented in `backend/.env.example`
and `frontend/.env.example`. The seed reads `ADMIN_EMAIL` /
`ADMIN_PASSWORD` (required) plus optional `ADMIN_NAME` and
`DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD`; re-running it is safe
and never resets seats on events that already have bookings.

> Docker note: the images were authored and their build-stage
> commands verified directly, but `docker build` itself was not
> run during development (no Docker on the dev machine).
> TODO(Phase 7): confirm a clean `docker compose --profile full
> up --build` on a Docker-enabled machine.

## Tests & coverage

```bash
cd backend && npm test          # unit tests (Jest)
cd backend && npm run test:e2e  # e2e tests (Supertest, test DB)
cd backend && npm run test:cov  # coverage report
cd frontend && npm test         # Vitest + React Testing Library
```

Real Phase 4 outputs: unit 126/126, e2e 69/69 (PostgreSQL);
unit coverage services 97.43–100%, rules 100%; e2e coverage
95.24% statements. Full tables in
`docs/test-reports/backend-coverage.md` and
`docs/test-reports/backend-test-report.md`. TODO(Phase 7):
refresh these numbers for the final submission.

## API reference

Interactive docs: Swagger UI at `/api/docs`, OpenAPI JSON at
`/api/docs-json` (bearer auth supported in the UI).
TODO(Phase 7): static endpoint table.

## Test report

TODO(Phase 7): real test-suite output (counts, coverage), pasted
from actual runs — see `docs/test-reports/`.

## Screenshots

TODO(Phase 7): real screenshots in `docs/screenshots/` — login,
dashboard, search, booking modal, my bookings, admin panel,
mobile view.

## Live demo

Not deployed yet — deployment needs the repo owner's Render and
Vercel accounts. Config is committed (`render.yaml`,
`frontend/vercel.json`, `frontend/netlify.toml`) with
step-by-step instructions in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). TODO(owner): deploy
and replace this section with the real URLs.

## My AI Usage

TODO(Phase 7): detailed section covering (1) which AI tools were
used, (2) how, with concrete examples, and (3) an honest
reflection on workflow impact, including where AI was wrong and
was corrected. The full, unedited chat history lives in
`prompts/`; every AI-assisted commit carries a `Co-authored-by`
trailer.
