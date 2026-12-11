# Backend Test Report

Generated: 2026-12-11 (pre-submission review refresh). Real output from local runs
against PostgreSQL 16 (test database `event_booking_test`). Commands are
given so every number can be reproduced. This refresh supersedes the
Phase 7 numbers after the event-deletion fix (e2e 73 → 74).

## Unit tests — `cd backend && npm run test:cov`

```
PASS src/common/http-exception.filter.spec.ts (14.932 s)
PASS src/bookings/bookings.service.spec.ts (15.529 s)
PASS src/bookings/booking.rules.spec.ts
PASS src/auth/auth.service.spec.ts
PASS src/common/domain-exceptions.spec.ts
PASS src/common/prisma.service.spec.ts
PASS src/common/clock.spec.ts
PASS src/events/events.service.spec.ts
PASS src/users/users.service.spec.ts (21.629 s)
PASS src/app.module.spec.ts (7.39 s)
Test Suites: 10 passed, 10 total
Tests:       126 passed, 126 total
```

126 unit tests across 10 suites: pure booking/event rules,
auth/events/bookings/users services against in-memory fake
repositories, domain exceptions, env validation, and the
seed-env parser. Includes the pre-submission deletion-policy
test: deleting an event whose bookings are all cancelled is
rejected with a 409 booking-history conflict (replacing the
old test that allowed it). Service coverage 97.43–100%, rules
100% (see `backend-coverage.md`).

## E2E tests — `cd backend && npm run test:e2e` (real PostgreSQL)

```
PASS test/bookings.e2e-spec.ts (12.068 s)
PASS test/integration/prisma-repositories.e2e-spec.ts
PASS test/concurrency.e2e-spec.ts (5.39 s)
PASS test/seed.e2e-spec.ts
PASS test/auth.e2e-spec.ts
PASS test/security.e2e-spec.ts
PASS test/errors.e2e-spec.ts
PASS test/swagger.e2e-spec.ts
PASS test/app.e2e-spec.ts
PASS test/events.e2e-spec.ts (10.377 s)
Test Suites: 10 passed, 10 total
Tests:       74 passed, 74 total
```

74 e2e tests across 10 suites against real PostgreSQL:
auth, events, bookings, repository integration, parallel-
booking concurrency (oversell guard), security (helmet,
rate limiting), error-shape hardening, Swagger, health, and
seed idempotence. New in this refresh: deleting an event
whose bookings are all cancelled returns 409
`EVENT_HAS_BOOKING_HISTORY` with the cancelled booking and
the event preserved (before the fix this returned 500).

## Lint & build

```
$ cd backend && npm run lint     # eslint "{src,test,prisma}/**/*.ts" — exit 0, no findings
$ cd backend && npm run build    # nest build — exit 0, dist/main.js emitted
$ cd frontend && npm run lint    # eslint . — exit 0, no findings
$ cd frontend && npm run build   # tsc -b && vite build — exit 0
```
