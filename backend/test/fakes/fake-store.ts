import {
  Booking,
  Event,
  User,
} from '../../src/common/domain-types';

/**
 * Shared in-memory store behind the fake repositories, so
 * cross-aggregate checks (e.g. "event has confirmed bookings")
 * behave the way the real database would.
 */
export class FakeStore {
  readonly events = new Map<string, Event>();
  readonly bookings = new Map<string, Booking>();
  readonly users = new Map<string, User>();
}

/** Deep-copies an entity the way a database round-trip would. */
export function clone<T>(value: T): T {
  return structuredClone(value);
}
