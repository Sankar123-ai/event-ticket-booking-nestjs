import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../common/clock';
import {
  BookingAlreadyCancelledError,
  BookingNotFoundError,
  EventAlreadyStartedError,
  EventNotFoundError,
  InsufficientSeatsError,
  NotBookingOwnerError,
} from '../common/domain-exceptions';
import { Booking, BookingStatus } from '../common/domain-types';
import { IdGenerator } from '../common/id-generator';
import {
  BOOKINGS_REPOSITORY,
  CLOCK,
  EVENTS_REPOSITORY,
  ID_GENERATOR,
} from '../common/tokens';
import { EventsRepository } from '../events/events.repository';
import {
  computeTotalPricePaise,
  isBookable,
  validateTicketCount,
} from './booking.rules';
import { BookingsRepository } from './bookings.repository';

// @Injectable ≈ Spring @Service: booking rules, no HTTP knowledge.
@Injectable()
export class BookingsService {
  constructor(
    @Inject(BOOKINGS_REPOSITORY)
    private readonly bookings: BookingsRepository,
    @Inject(EVENTS_REPOSITORY)
    private readonly events: EventsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  /**
   * Books tickets for an event. Validation order is deliberate:
   * malformed counts (400) first, then the started check (409),
   * then the atomic seat decrement — the decrement is the real
   * oversell guard, because a read-check-write sequence would
   * race two simultaneous bookings for the last seats. The total
   * price snapshots the ticket price at booking time.
   */
  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<Booking> {
    const event = await this.events.findById(eventId);
    if (!event) throw new EventNotFoundError(eventId);
    validateTicketCount(tickets, event.seatsAvailable);
    const now = this.clock.now();
    if (!isBookable(event, now)) {
      throw new EventAlreadyStartedError();
    }
    const booking: Booking = {
      id: this.ids.next(),
      userId,
      eventId,
      tickets,
      totalPricePaise: computeTotalPricePaise(event.ticketPricePaise, tickets),
      bookedAt: now,
      status: BookingStatus.CONFIRMED,
      cancelledAt: null,
    };
    // One atomic repository operation: conditional seat decrement
    // + booking insert in a single DB transaction (Phase 3), so a
    // lost race can never leave seats decremented without a
    // booking, or a booking without seats.
    const created = await this.bookings.createWithSeatDecrement(booking);
    if (!created) {
      throw new InsufficientSeatsError(tickets, event.seatsAvailable);
    }
    return booking;
  }

  /**
   * Cancels a booking and returns its tickets to the event.
   * Only the owner may cancel (403), only once (409), and only
   * before the event starts (409). The status flip and seat
   * restore are one atomic repository operation, so a repeated
   * cancel can never restore the same seats twice.
   */
  async cancelBooking(userId: string, bookingId: string): Promise<Booking> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) throw new BookingNotFoundError(bookingId);
    if (booking.userId !== userId) {
      throw new NotBookingOwnerError();
    }
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BookingAlreadyCancelledError();
    }
    const event = await this.events.findById(booking.eventId);
    if (!event) throw new EventNotFoundError(booking.eventId);
    const now = this.clock.now();
    if (!isBookable(event, now)) {
      throw new EventAlreadyStartedError();
    }
    return this.bookings.cancelWithSeatRestore(booking, now);
  }

  /** The caller's bookings, newest first. */
  async listMyBookings(userId: string): Promise<Booking[]> {
    return this.bookings.findByUserId(userId);
  }
}
