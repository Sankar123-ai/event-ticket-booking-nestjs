/**
 * Dependency-injection tokens. Services depend on interfaces via
 * these tokens, never on concrete implementations (≈ injecting an
 * interface with @Qualifier in Spring). Phase 3 binds the Prisma
 * implementations; unit tests bind in-memory fakes.
 */
export const CLOCK = Symbol('CLOCK');
export const ID_GENERATOR = Symbol('ID_GENERATOR');
export const EVENTS_REPOSITORY = Symbol('EVENTS_REPOSITORY');
export const BOOKINGS_REPOSITORY = Symbol('BOOKINGS_REPOSITORY');
export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');
