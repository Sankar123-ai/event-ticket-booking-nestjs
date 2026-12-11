# Frontend Test Report

Generated: 2026-12-11 01:57 IST. Real output from the Phase 7 refresh run.

## Command — `cd frontend && npm test`

```
✓ src/pages/RegisterPage.test.tsx (3 tests) 2786ms
✓ RegisterPage (3)
✓ validates name, email, password length, and confirmation match 1311ms
✓ registers and navigates home on success 723ms
✓ shows the server message when the email is already registered 699ms
✓ src/pages/DashboardPage.test.tsx (7 tests) 2721ms
✓ DashboardPage (7)
✓ renders upcoming events from the list endpoint 421ms
✓ debounces search text and converts rupee prices to paise 919ms
✓ searches by category and clears filters back to the plain list 796ms
✓ src/pages/AdminPage.test.tsx (7 tests) 3902ms
✓ AdminPage (7)
✓ lists existing events for management 302ms
✓ validates the create form before calling the API 585ms
✓ creates an event with the price converted to paise 1095ms
✓ shows the duplicate-code server error in the form 931ms
✓ edit mode hides the seats field and updates without seatsAvailable 468ms
✓ src/pages/MyBookingsPage.test.tsx (6 tests) 1286ms
✓ MyBookingsPage (6)
✓ cancels through the confirmation dialog and updates the status 301ms
✓ src/pages/LoginPage.test.tsx (5 tests) 2363ms
✓ LoginPage (5)
✓ shows validation errors for empty fields and does not call the API 538ms
✓ rejects a malformed email and a short password 585ms
✓ logs in, stores the session, and navigates home 514ms
✓ shows the API error message on invalid credentials 512ms
✓ src/components/BookingModal.test.tsx (6 tests) 1316ms
✓ BookingModal (6)
✓ shows the event and a live total that follows the quantity 601ms
✓ src/auth/AuthContext.test.tsx (6 tests) 799ms
✓ AuthContext (6)
✓ login stores the session in sessionStorage and exposes the user 405ms
✓ src/components/EventCard.test.tsx (5 tests) 504ms
✓ src/App.test.tsx (4 tests) 1389ms
✓ App routing (4)
✓ sends unauthenticated visitors to the login page 690ms
✓ logs out back to the login page 309ms
✓ src/api/client.test.ts (6 tests) 79ms
✓ src/utils/money.test.ts (7 tests) 47ms
✓ src/auth/guards.test.tsx (5 tests) 61ms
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
money formatting utilities.
