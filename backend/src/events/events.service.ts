import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Clock } from '../common/clock';
import {
  EventCodeAlreadyExistsError,
  EventHasBookingHistoryError,
  EventHasConfirmedBookingsError,
  EventNotFoundError,
  SeatsUpdateNotAllowedError,
} from '../common/domain-exceptions';
import { Event, EventCategory, Page } from '../common/domain-types';
import { IdGenerator } from '../common/id-generator';
import { CLOCK, EVENTS_REPOSITORY, ID_GENERATOR } from '../common/tokens';
import { parseInput } from '../common/validation';
import { validateAddSeats } from '../bookings/booking.rules';
import { EventSearchFilters, EventsRepository } from './events.repository';

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  /** ISO 8601 string or Date; normalised to a UTC Date. */
  startsAt: Date | string;
  ticketPricePaise: number;
  seatsAvailable: number;
}

export type UpdateEventInput = Partial<CreateEventInput>;

const categorySchema = z.enum([
  EventCategory.CONCERT,
  EventCategory.CONFERENCE,
  EventCategory.SPORTS,
  EventCategory.THEATRE,
]);

const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'must not be empty'),
  name: z.string().trim().min(1, 'must not be empty'),
  venue: z.string().trim().min(1, 'must not be empty'),
  category: categorySchema,
  startsAt: z.coerce.date({ error: 'must be a valid date' }),
  ticketPricePaise: z
    .number()
    .int('must be a whole number of paise')
    .min(0, 'must not be negative'),
  seatsAvailable: z
    .number()
    .int('must be a whole number')
    .min(0, 'must not be negative'),
});

const updateEventSchema = createEventSchema.partial();

export interface PaginationInput {
  page?: number;
  limit?: number;
}

export interface SearchEventsInput extends PaginationInput {
  q?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: Date | string;
  dateTo?: Date | string;
  minPricePaise?: number;
  maxPricePaise?: number;
}

const paginationSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(50).default(12),
});

const searchSchema = paginationSchema
  .extend({
    q: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: categorySchema.optional(),
    dateFrom: z.coerce.date({ error: 'must be a valid date' }).optional(),
    dateTo: z.coerce.date({ error: 'must be a valid date' }).optional(),
    minPricePaise: z.number().int().min(0).optional(),
    maxPricePaise: z.number().int().min(0).optional(),
  })
  .refine(
    (v) =>
      v.minPricePaise === undefined ||
      v.maxPricePaise === undefined ||
      v.minPricePaise <= v.maxPricePaise,
    {
      message: 'minPricePaise must not exceed maxPricePaise',
      path: ['minPricePaise'],
    },
  )
  .refine(
    (v) =>
      v.dateFrom === undefined ||
      v.dateTo === undefined ||
      v.dateFrom.getTime() <= v.dateTo.getTime(),
    {
      message: 'dateFrom must not be after dateTo',
      path: ['dateFrom'],
    },
  );

// @Injectable ≈ Spring @Service: business logic, no HTTP knowledge.
@Injectable()
export class EventsService {
  constructor(
    @Inject(EVENTS_REPOSITORY)
    private readonly events: EventsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  /**
   * Creates an event. The event code must be unique across all
   * events; a duplicate is a 409 conflict, not a validation error,
   * because the request is well-formed but clashes with state.
   */
  async createEvent(input: CreateEventInput): Promise<Event> {
    const data = parseInput(createEventSchema, input);
    const existing = await this.events.findByCode(data.eventCode);
    if (existing) {
      throw new EventCodeAlreadyExistsError(data.eventCode);
    }
    const now = this.clock.now();
    return this.events.create({
      id: this.ids.next(),
      ...data,
      createdAt: now,
      updatedAt: now,
    });
  }

  /** Returns one event or throws EventNotFoundError (404). */
  async getEvent(id: string): Promise<Event> {
    const event = await this.events.findById(id);
    if (!event) throw new EventNotFoundError(id);
    return event;
  }

  /**
   * Batch lookup keyed by id, for enriching booking summaries
   * without an N+1. Unknown ids are simply absent from the map
   * (defensive: deletion is blocked while bookings exist, but
   * summaries must never crash on a missing event).
   */
  async getEventsByIds(ids: string[]): Promise<Map<string, Event>> {
    if (ids.length === 0) return new Map();
    const found = await this.events.findByIds([...new Set(ids)]);
    return new Map(found.map((event) => [event.id, event]));
  }

  /**
   * Updates an event's details. Keeping its own code is fine;
   * taking another event's code is a 409. seatsAvailable is
   * rejected here on purpose: seats change only via add-seats,
   * bookings, and cancellations, so inventory has one audit path.
   */
  async updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
    const current = await this.getEvent(id);
    if (
      input !== null &&
      typeof input === 'object' &&
      'seatsAvailable' in input
    ) {
      throw new SeatsUpdateNotAllowedError();
    }
    const changes = parseInput(updateEventSchema, input);
    if (
      changes.eventCode !== undefined &&
      changes.eventCode !== current.eventCode
    ) {
      const clash = await this.events.findByCode(changes.eventCode);
      if (clash) {
        throw new EventCodeAlreadyExistsError(changes.eventCode);
      }
    }
    return this.events.update({
      ...current,
      ...changes,
      updatedAt: this.clock.now(),
    });
  }

  /**
   * Deletes an event only when it has no bookings at all.
   * Confirmed bookings block with EVENT_HAS_CONFIRMED_BOOKINGS;
   * cancelled-only history blocks with EVENT_HAS_BOOKING_HISTORY.
   * Blocking (409) beats cascading: booking history — paid or
   * cancelled — is a record users rely on and is never erased,
   * and deletion must never fall through to a database
   * foreign-key error.
   */
  async deleteEvent(id: string): Promise<void> {
    await this.getEvent(id);
    if (await this.events.hasConfirmedBookings(id)) {
      throw new EventHasConfirmedBookingsError();
    }
    if ((await this.events.countBookingsForEvent(id)) > 0) {
      throw new EventHasBookingHistoryError();
    }
    await this.events.delete(id);
  }

  /**
   * Upcoming events only (startsAt > now), soonest first,
   * paginated. Defaults: page 1, limit 12, limit capped at 50.
   */
  async listUpcomingEvents(
    pagination: PaginationInput = {},
  ): Promise<Page<Event>> {
    const { page, limit } = parseInput(paginationSchema, pagination);
    return this.events.listUpcoming(this.clock.now(), {}, { page, limit });
  }

  /**
   * Filtered upcoming-event search. Filters combine (AND);
   * invalid ranges are rejected instead of silently matching
   * everything, so client bugs surface early.
   */
  async searchEvents(input: SearchEventsInput = {}): Promise<Page<Event>> {
    const parsed = parseInput(searchSchema, input);
    const filters: EventSearchFilters = {
      q: parsed.q,
      venue: parsed.venue,
      category: parsed.category,
      dateFrom: parsed.dateFrom,
      dateTo: parsed.dateTo,
      minPricePaise: parsed.minPricePaise,
      maxPricePaise: parsed.maxPricePaise,
    };
    return this.events.listUpcoming(this.clock.now(), filters, {
      page: parsed.page,
      limit: parsed.limit,
    });
  }

  /**
   * Adds seats to an event — the only way inventory grows
   * outside cancellations (see the seat policy on updateEvent).
   */
  async addSeats(id: string, seats: number): Promise<Event> {
    await this.getEvent(id);
    validateAddSeats(seats);
    return this.events.incrementSeats(id, seats, this.clock.now());
  }
}
