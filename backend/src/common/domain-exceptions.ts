/**
 * Domain exceptions. Each carries a stable machine-readable code
 * and an HTTP status hint; the global exception filter (Phase 4)
 * maps them to the API error shape. Services throw these instead
 * of HTTP exceptions so the domain layer stays transport-agnostic
 * (≈ throwing a custom RuntimeException in a Spring service and
 * translating it in a @ControllerAdvice).
 */
export abstract class DomainError extends Error {
  abstract readonly code: string;
  abstract readonly httpStatus: number;

  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Input failed validation; details lists one message per problem. */
export class ValidationError extends DomainError {
  readonly code = 'VALIDATION_ERROR';
  readonly httpStatus = 400;

  constructor(readonly details: string[]) {
    super('Validation failed');
  }
}

export class EventCodeAlreadyExistsError extends DomainError {
  readonly code = 'EVENT_CODE_ALREADY_EXISTS';
  readonly httpStatus = 409;

  constructor(eventCode: string) {
    super(`An event with code "${eventCode}" already exists`);
  }
}

export class EventNotFoundError extends DomainError {
  readonly code = 'EVENT_NOT_FOUND';
  readonly httpStatus = 404;

  constructor(id: string) {
    super(`Event ${id} was not found`);
  }
}

export class InvalidTicketCountError extends DomainError {
  readonly code = 'INVALID_TICKET_COUNT';
  readonly httpStatus = 400;

  constructor() {
    super('Tickets must be a whole number of at least 1');
  }
}

export class InsufficientSeatsError extends DomainError {
  readonly code = 'INSUFFICIENT_SEATS';
  readonly httpStatus = 409;

  constructor(requested: number, available: number) {
    super(
      `Cannot book ${requested} tickets: only ${available} seats available`,
    );
  }
}

export class EventAlreadyStartedError extends DomainError {
  readonly code = 'EVENT_ALREADY_STARTED';
  readonly httpStatus = 409;

  constructor() {
    super('This event has already started and cannot be booked');
  }
}

export class BookingNotFoundError extends DomainError {
  readonly code = 'BOOKING_NOT_FOUND';
  readonly httpStatus = 404;

  constructor(id: string) {
    super(`Booking ${id} was not found`);
  }
}

export class NotBookingOwnerError extends DomainError {
  readonly code = 'NOT_BOOKING_OWNER';
  readonly httpStatus = 403;

  constructor() {
    super('Only the user who made a booking can cancel it');
  }
}

export class BookingAlreadyCancelledError extends DomainError {
  readonly code = 'BOOKING_ALREADY_CANCELLED';
  readonly httpStatus = 409;

  constructor() {
    super('This booking has already been cancelled');
  }
}

export class EventHasConfirmedBookingsError extends DomainError {
  readonly code = 'EVENT_HAS_CONFIRMED_BOOKINGS';
  readonly httpStatus = 409;

  constructor() {
    super('Cannot delete an event that has confirmed bookings');
  }
}

export class EventHasBookingHistoryError extends DomainError {
  readonly code = 'EVENT_HAS_BOOKING_HISTORY';
  readonly httpStatus = 409;

  constructor() {
    super(
      'Cannot delete an event that has booking history: cancelled bookings must be preserved',
    );
  }
}

export class SeatsUpdateNotAllowedError extends DomainError {
  readonly code = 'SEATS_UPDATE_NOT_ALLOWED';
  readonly httpStatus = 400;

  constructor() {
    super('seatsAvailable cannot be changed here; use the add-seats endpoint');
  }
}

export class InvalidSeatsError extends DomainError {
  readonly code = 'INVALID_SEATS';
  readonly httpStatus = 400;

  constructor() {
    super('Seats must be a positive whole number');
  }
}

export class EmailAlreadyRegisteredError extends DomainError {
  readonly code = 'EMAIL_ALREADY_REGISTERED';
  readonly httpStatus = 409;

  constructor(email: string) {
    super(`An account with email "${email}" already exists`);
  }
}

export class InvalidCredentialsError extends DomainError {
  readonly code = 'INVALID_CREDENTIALS';
  readonly httpStatus = 401;

  constructor() {
    // One message for unknown email and wrong password alike, so
    // the API never reveals which emails are registered.
    super('Invalid email or password');
  }
}
