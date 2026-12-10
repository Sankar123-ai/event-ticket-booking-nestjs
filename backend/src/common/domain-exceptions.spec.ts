import {
  BookingAlreadyCancelledError,
  DomainError,
  EventAlreadyStartedError,
  EventCodeAlreadyExistsError,
  EventHasConfirmedBookingsError,
  EventNotFoundError,
  InsufficientSeatsError,
  InvalidTicketCountError,
  NotBookingOwnerError,
  ValidationError,
} from './domain-exceptions';

describe('domain exceptions', () => {
  it('carry a stable code, message and HTTP status hint', () => {
    const err = new EventCodeAlreadyExistsError('CON-101');
    expect(err).toBeInstanceOf(DomainError);
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe('EVENT_CODE_ALREADY_EXISTS');
    expect(err.httpStatus).toBe(409);
    expect(err.message).toContain('CON-101');
  });

  it('map each rule violation to its decided status code', () => {
    expect(new EventNotFoundError('x').httpStatus).toBe(404);
    expect(new InvalidTicketCountError().httpStatus).toBe(400);
    expect(new InsufficientSeatsError(5, 3).httpStatus).toBe(409);
    expect(new EventAlreadyStartedError().httpStatus).toBe(409);
    expect(new NotBookingOwnerError().httpStatus).toBe(403);
    expect(new BookingAlreadyCancelledError().httpStatus).toBe(409);
    expect(new EventHasConfirmedBookingsError().httpStatus).toBe(409);
  });

  it('validation errors carry structured details for the API filter', () => {
    const err = new ValidationError(['tickets: must be a whole number']);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.httpStatus).toBe(400);
    expect(err.details).toEqual(['tickets: must be a whole number']);
  });

  it('insufficient-seats message states requested vs available', () => {
    const err = new InsufficientSeatsError(5, 3);
    expect(err.message).toContain('5');
    expect(err.message).toContain('3');
  });
});
