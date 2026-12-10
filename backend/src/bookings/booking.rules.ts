import {
  InsufficientSeatsError,
  InvalidSeatsError,
  InvalidTicketCountError,
  ValidationError,
} from '../common/domain-exceptions';
import { BookingStatus } from '../common/domain-types';

/**
 * Pure booking rules. These functions know nothing about HTTP,
 * Nest, or the database — they take values and either return a
 * value or throw a domain exception, which keeps every rule
 * unit-testable in isolation.
 */

/**
 * A ticket count is valid only as a whole number of at least 1
 * that does not exceed the seats available. Anything else —
 * 0, negatives, fractions, strings, missing values — is rejected
 * and must leave seatsAvailable unchanged.
 */
export function validateTicketCount(
  tickets: unknown,
  seatsAvailable: number,
): asserts tickets is number {
  if (
    typeof tickets !== 'number' ||
    !Number.isInteger(tickets) ||
    tickets < 1
  ) {
    throw new InvalidTicketCountError();
  }
  if (tickets > seatsAvailable) {
    throw new InsufficientSeatsError(tickets, seatsAvailable);
  }
}

/**
 * Total price in paise, snapshotted from the ticket price at
 * booking time so later price changes never rewrite history.
 */
export function computeTotalPricePaise(
  ticketPricePaise: number,
  tickets: number,
): number {
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new InvalidTicketCountError();
  }
  if (!Number.isInteger(ticketPricePaise) || ticketPricePaise < 0) {
    throw new ValidationError([
      'ticketPricePaise: must be a non-negative whole number of paise',
    ]);
  }
  return ticketPricePaise * tickets;
}

/** An event can be booked only before it starts (startsAt > now). */
export function isBookable(event: { startsAt: Date }, now: Date): boolean {
  return event.startsAt.getTime() > now.getTime();
}

/**
 * A booking can be cancelled only while it is still confirmed
 * and its event has not started yet.
 */
export function canCancel(
  booking: { status: BookingStatus },
  event: { startsAt: Date },
  now: Date,
): boolean {
  return (
    booking.status === BookingStatus.CONFIRMED &&
    event.startsAt.getTime() > now.getTime()
  );
}

/** add-seats accepts only a positive whole number of seats. */
export function validateAddSeats(seats: unknown): asserts seats is number {
  if (typeof seats !== 'number' || !Number.isInteger(seats) || seats < 1) {
    throw new InvalidSeatsError();
  }
}
