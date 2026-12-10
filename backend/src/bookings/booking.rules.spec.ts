import {
  canCancel,
  computeTotalPricePaise,
  isBookable,
  validateAddSeats,
  validateTicketCount,
} from './booking.rules';
import {
  InsufficientSeatsError,
  InvalidSeatsError,
  InvalidTicketCountError,
} from '../common/domain-exceptions';
import { BookingStatus } from '../common/domain-types';

describe('validateTicketCount', () => {
  it.each([0, -1, 1.5, '2', undefined, null, NaN, Infinity])(
    'rejects %p as an invalid ticket count (400)',
    (tickets) => {
      expect(() => validateTicketCount(tickets, 10)).toThrow(
        InvalidTicketCountError,
      );
    },
  );

  it('rejects more tickets than seats available (409)', () => {
    expect(() => validateTicketCount(11, 10)).toThrow(
      InsufficientSeatsError,
    );
  });

  it('accepts exactly the remaining seats', () => {
    expect(() => validateTicketCount(10, 10)).not.toThrow();
  });

  it('accepts 1 ticket when seats are available', () => {
    expect(() => validateTicketCount(1, 10)).not.toThrow();
  });
});

describe('computeTotalPricePaise', () => {
  it('multiplies the ticket price snapshot by the ticket count', () => {
    expect(computeTotalPricePaise(49900, 3)).toBe(149700);
  });

  it('supports free events (price 0)', () => {
    expect(computeTotalPricePaise(0, 2)).toBe(0);
  });

  it('rejects a non-integer ticket count', () => {
    expect(() => computeTotalPricePaise(1000, 1.5)).toThrow(
      InvalidTicketCountError,
    );
  });

  it('rejects a negative or fractional price', () => {
    expect(() => computeTotalPricePaise(-100, 1)).toThrow();
    expect(() => computeTotalPricePaise(10.5, 1)).toThrow();
  });
});

describe('isBookable', () => {
  const now = new Date('2026-12-10T12:00:00.000Z');

  it('is true for a future event', () => {
    expect(
      isBookable({ startsAt: new Date('2026-12-10T12:00:01.000Z') }, now),
    ).toBe(true);
  });

  it('is false for a past event', () => {
    expect(
      isBookable({ startsAt: new Date('2026-12-10T11:59:59.000Z') }, now),
    ).toBe(false);
  });

  it('is false at the exact start instant (startsAt <= now)', () => {
    expect(isBookable({ startsAt: now }, now)).toBe(false);
  });
});

describe('canCancel', () => {
  const now = new Date('2026-12-10T12:00:00.000Z');
  const future = { startsAt: new Date('2026-12-11T12:00:00.000Z') };
  const started = { startsAt: new Date('2026-12-10T11:00:00.000Z') };

  it('allows cancelling a confirmed booking before the event starts', () => {
    expect(
      canCancel({ status: BookingStatus.CONFIRMED }, future, now),
    ).toBe(true);
  });

  it('forbids cancelling an already-cancelled booking', () => {
    expect(
      canCancel({ status: BookingStatus.CANCELLED }, future, now),
    ).toBe(false);
  });

  it('forbids cancelling once the event has started', () => {
    expect(
      canCancel({ status: BookingStatus.CONFIRMED }, started, now),
    ).toBe(false);
  });
});

describe('validateAddSeats', () => {
  it.each([0, -5, 2.5, '50', undefined, null, NaN])(
    'rejects %p as an invalid seats value (400)',
    (seats) => {
      expect(() => validateAddSeats(seats)).toThrow(InvalidSeatsError);
    },
  );

  it('accepts a positive integer', () => {
    expect(() => validateAddSeats(50)).not.toThrow();
  });
});
