# Backend Test Report

Generated: 2026-12-11 01:57 IST. Real output from the Phase 7 refresh runs
against PostgreSQL 16. Commands are given so every number can
be reproduced.

## Unit tests — `cd backend && npm run test:cov`

```
PASS src/bookings/bookings.service.spec.ts (22.803 s)
PASS src/common/http-exception.filter.spec.ts
PASS src/bookings/booking.rules.spec.ts
PASS src/events/events.service.spec.ts (26.867 s)
PASS src/auth/auth.service.spec.ts
PASS src/common/domain-exceptions.spec.ts
PASS src/common/prisma.service.spec.ts
PASS src/common/clock.spec.ts
PASS src/users/users.service.spec.ts (30.411 s)
PASS src/app.module.spec.ts (7.122 s)
Test Suites: 10 passed, 10 total
Tests:       126 passed, 126 total
Time:        55.386 s
```

126 unit tests across 10 suites: pure booking/event rules,
auth/events/bookings/users services against in-memory fake
repositories, domain exceptions, env validation, and the
seed-env parser. Service coverage 97.43–100%, rules 100%
(see `backend-coverage.md`).

## E2E tests — `cd backend && npm run test:e2e:cov`

```
PASS test/events.e2e-spec.ts (31.037 s)
PASS test/bookings.e2e-spec.ts (7.856 s)
PASS test/integration/prisma-repositories.e2e-spec.ts (6.485 s)
PASS test/concurrency.e2e-spec.ts (6.814 s)
PASS test/seed.e2e-spec.ts
PASS test/auth.e2e-spec.ts
PASS test/security.e2e-spec.ts
PASS test/errors.e2e-spec.ts
PASS test/swagger.e2e-spec.ts
PASS test/app.e2e-spec.ts
Test Suites: 10 passed, 10 total
Tests:       73 passed, 73 total
Time:        60.546 s
```

73 e2e tests across 10 suites run against the real test
PostgreSQL (`event_booking_test`) via Supertest: auth flows
and throttling, role guards (401/403), event CRUD + unique
eventCode 409s, search filters + pagination, booking rules
(invalid tickets, oversell, past event, price snapshot),
cancellation semantics, add-seats, the error-envelope shape,
Swagger availability, seed smoke test, and the concurrency
suite — many parallel bookings against real PostgreSQL
asserting seats never go negative and booked tickets never
exceed initial seats.

## Summary

| Suite | Command | Result |
|---|---|---|
| Backend unit | `npm run test:cov` | 126/126 passed |
| Backend e2e | `npm run test:e2e:cov` | 73/73 passed |
| Backend e2e coverage | (same run) | 95.24% statements |
