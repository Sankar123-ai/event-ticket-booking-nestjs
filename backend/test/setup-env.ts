// Test-only environment defaults so unit tests never depend on a
// developer's .env. Real values in CI/local runs take precedence.
process.env.DATABASE_URL ??=
  'postgresql://eventhub:eventhub_local_dev@localhost:5432/event_booking_test';
process.env.TEST_DATABASE_URL ??= process.env.DATABASE_URL;
process.env.JWT_SECRET ??= 'test-only-secret-at-least-16-chars';
