# Frontend Test Report

Generated: 2026-12-11 (pre-submission review refresh). Real output from local runs
against PostgreSQL 16 (test database `event_booking_test`). Commands are
given so every number can be reproduced. This refresh supersedes the
Phase 7 numbers after the event-deletion fix (e2e 73 → 74).

## Command — `cd frontend && npm test`

```
✓ src/pages/RegisterPage.test.tsx (3 tests) 1978ms
✓ RegisterPage (3)
✓ validates name, email, password length, and confirmation match 865ms
✓ registers and navigates home on success 599ms
✓ shows the server message when the email is already registered 508ms
✓ src/pages/DashboardPage.test.tsx (7 tests) 2087ms
✓ DashboardPage (7)
✓ debounces search text and converts rupee prices to paise 889ms
✓ searches by category and clears filters back to the plain list 591ms
✓ src/pages/AdminPage.test.tsx (7 tests) 3001ms
✓ AdminPage (7)
✓ validates the create form before calling the API 394ms
✓ creates an event with the price converted to paise 776ms
✓ shows the duplicate-code server error in the form 731ms
✓ edit mode hides the seats field and updates without seatsAvailable 498ms
✓ src/App.test.tsx (4 tests) 870ms
✓ App routing (4)
✓ sends unauthenticated visitors to the login page 391ms
✓ src/pages/LoginPage.test.tsx (5 tests) 1891ms
✓ LoginPage (5)
✓ shows validation errors for empty fields and does not call the API 413ms
✓ rejects a malformed email and a short password 388ms
✓ logs in, stores the session, and navigates home 523ms
✓ shows the API error message on invalid credentials 481ms
✓ src/components/BookingModal.test.tsx (6 tests) 1091ms
✓ BookingModal (6)
✓ shows the event and a live total that follows the quantity 499ms
✓ src/auth/AuthContext.test.tsx (6 tests) 620ms
✓ AuthContext (6)
✓ login stores the session in sessionStorage and exposes the user 312ms
✓ src/pages/MyBookingsPage.test.tsx (6 tests) 1009ms
✓ MyBookingsPage (6)
✓ shows Cancel only on cancellable bookings 300ms
✓ src/components/EventCard.test.tsx (5 tests) 481ms
✓ src/api/client.test.ts (6 tests) 19ms
✓ src/utils/money.test.ts (7 tests) 7ms
✓ src/auth/guards.test.tsx (5 tests) 59ms
Test Files  12 passed (12)
Tests  67 passed (67)
```

67 tests across 12 files (Vitest + React Testing Library,
API mocked at the single `src/api/client.ts` module): login
and register form validation, route guards and role-based
UI, event card disabled states (sold out / already started),
search/filter bar behaviour incl. debounce and clear-filters,
booking modal quantity rules and live totals, cancel flow
with confirmation, admin forms, toasts, and the paise→rupee
money formatting utilities. Frontend lint (`eslint .`) and
production build (`tsc -b && vite build`) both exit 0 in
this refresh.
