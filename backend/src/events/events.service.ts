import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Clock } from '../common/clock';
import {
  EventCodeAlreadyExistsError,
  EventHasConfirmedBookingsError,
  EventNotFoundError,
  SeatsUpdateNotAllowedError,
} from '../common/domain-exceptions';
import { Event, EventCategory } from '../common/domain-types';
import { IdGenerator } from '../common/id-generator';
import { CLOCK, EVENTS_REPOSITORY, ID_GENERATOR } from '../common/tokens';
import { parseInput } from '../common/validation';
import { EventsRepository } from './events.repository';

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
   * Deletes an event, unless it still has confirmed bookings.
   * Blocking (409) beats cascading: silently erasing paid
   * bookings would destroy records users rely on.
   */
  async deleteEvent(id: string): Promise<void> {
    await this.getEvent(id);
    if (await this.events.hasConfirmedBookings(id)) {
      throw new EventHasConfirmedBookingsError();
    }
    await this.events.delete(id);
  }
}
