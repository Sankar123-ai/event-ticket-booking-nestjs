# Backend Test Report

Generated: 2026-12-11 04:10 IST (Phase 4). Real outputs from
fresh full runs; e2e ran against real PostgreSQL 16
(`event_booking_test` on localhost:5432).

## Unit tests — `cd backend && npm test`

```
Test Suites: 10 passed, 10 total
Tests:       126 passed, 126 total
```

Suites: app.module, auth.service, booking.rules,
bookings.service, clock, domain-exceptions,
http-exception.filter, prisma.service, events.service,
users.service. Services run against in-memory fake
repositories; rules are pure functions.

## E2E tests — `cd backend && npm run test:e2e`

```
PASS test/events.e2e-spec.ts
PASS test/bookings.e2e-spec.ts
PASS test/concurrency.e2e-spec.ts
PASS test/auth.e2e-spec.ts
PASS test/integration/prisma-repositories.e2e-spec.ts
PASS test/security.e2e-spec.ts
PASS test/errors.e2e-spec.ts
PASS test/swagger.e2e-spec.ts
PASS test/app.e2e-spec.ts

Test Suites: 9 passed, 9 total
Tests:       69 passed, 69 total
```

What the e2e suite proves, by file:

- `auth.e2e-spec.ts` (7) — register/login, duplicate email 409,
  validation 400s, identical 401 for unknown email vs wrong
  password, 401 without/garbage token, public health.
- `events.e2e-spec.ts` (27) — admin CRUD, role 403s, duplicate
  code 409, upcoming-only paginated listing, combined search
  filters, seat-policy 400 on PUT, delete rules, plus Phase 4
  hardening: 14 invalid search/pagination inputs → 400,
  `q` matching event code, add-seats on a past event.
- `bookings.e2e-spec.ts` — booking decrements seats and
  snapshots price, invalid ticket counts, oversell 409 with
  seats unchanged, past-event 409, owner-only cancel, double
  cancel 409, cancel-after-start 409, my-bookings isolation.
- `concurrency.e2e-spec.ts` — parallel bookings against real
  PostgreSQL: seats never negative, total booked ≤ initial.
- `integration/prisma-repositories.e2e-spec.ts` — repository
  contracts against real PostgreSQL.
- `security.e2e-spec.ts` (3, Phase 4) — helmet headers present,
  login rate-limited to 429 `TOO_MANY_REQUESTS` in the standard
  error shape, non-auth routes unthrottled.
- `errors.e2e-spec.ts` (4, Phase 4) — unknown route and wrong
  method → 404 `NOT_FOUND` shape; malformed JSON → 400
  `VALIDATION_ERROR` with stable message.
- `swagger.e2e-spec.ts` (2, Phase 4) — `/api/docs-json` covers
  auth/events/bookings/health with a bearer scheme; `/api/docs`
  serves the UI HTML.
- `app.e2e-spec.ts` — scaffold health smoke test.

## Coverage

See `backend-coverage.md` in this folder: unit run 79.79%
statements overall with services at 97.43–100% and rules at
100% (thresholds pass); e2e run 95.24% statements overall.
