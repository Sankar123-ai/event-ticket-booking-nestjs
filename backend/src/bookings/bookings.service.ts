import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../common/clock';
import {
  EventAlreadyStartedError,
  EventNotFoundError,
  InsufficientSeatsError,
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
    const decremented = await this.events.decrementSeatsIfAvailable(
      eventId,
      tickets,
    );
    if (!decremented) {
      throw new InsufficientSeatsError(tickets, event.seatsAvailable);
    }
    return this.bookings.create({
      id: this.ids.next(),
      userId,
      eventId,
      tickets,
      totalPricePaise: computeTotalPricePaise(event.ticketPricePaise, tickets),
      bookedAt: now,
      status: BookingStatus.CONFIRMED,
      cancelledAt: null,
    });
  }
}
