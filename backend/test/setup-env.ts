// Test-only environment defaults so unit tests never depend on a
// developer's .env. Real values in CI/local runs take precedence.
process.env.DATABASE_URL ??=
  'postgresql://eventhub:eventhub_local_dev@localhost:5432/event_booking_test';
process.env.TEST_DATABASE_URL ??= process.env.DATABASE_URL;
process.env.JWT_SECRET ??= 'test-only-secret-at-least-16-chars';
// Suites log in repeatedly in beforeEach; keep the auth throttler
// roomy by default. security.e2e-spec.ts tightens it via env.
process.env.AUTH_THROTTLE_LIMIT ??= '10000';
