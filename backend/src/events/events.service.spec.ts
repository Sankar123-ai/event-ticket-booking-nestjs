import { FakeClock } from '../common/clock';
import {
  EventCategory,
  BookingStatus,
} from '../common/domain-types';
import {
  EventCodeAlreadyExistsError,
  EventHasConfirmedBookingsError,
  EventNotFoundError,
  SeatsUpdateNotAllowedError,
  ValidationError,
} from '../common/domain-exceptions';
import { FakeStore } from '../../test/fakes/fake-store';
import { InMemoryEventsRepository } from '../../test/fakes/in-memory-events.repository';
import { SequentialIdGenerator } from '../../test/fakes/sequential-id-generator';
import { CreateEventInput, EventsService } from './events.service';

const NOW = new Date('2026-12-10T12:00:00.000Z');

function validInput(
  overrides: Partial<CreateEventInput> = {},
): CreateEventInput {
  return {
    eventCode: 'CON-101',
    name: 'Hyderabad Rock Fest',
    venue: 'Hyderabad Arena',
    category: EventCategory.CONCERT,
    startsAt: '2026-12-20T18:00:00.000Z',
    ticketPricePaise: 79900,
    seatsAvailable: 240,
    ...overrides,
  };
}

describe('EventsService', () => {
  let store: FakeStore;
  let clock: FakeClock;
  let service: EventsService;

  beforeEach(() => {
    store = new FakeStore();
    clock = new FakeClock(NOW);
    service = new EventsService(
      new InMemoryEventsRepository(store),
      clock,
      new SequentialIdGenerator(),
    );
  });

  describe('createEvent', () => {
    it('creates an event with generated id and clock timestamps', async () => {
      const event = await service.createEvent(validInput());
      expect(event.id).toBe('id-1');
      expect(event.eventCode).toBe('CON-101');
      expect(event.startsAt.toISOString()).toBe(
        '2026-12-20T18:00:00.000Z',
      );
      expect(event.createdAt).toEqual(NOW);
      expect(event.updatedAt).toEqual(NOW);
      expect(store.events.get('id-1')?.name).toBe(
        'Hyderabad Rock Fest',
      );
    });

    it('accepts a Date instance for startsAt', async () => {
      const event = await service.createEvent(
        validInput({ startsAt: new Date('2026-12-21T10:00:00.000Z') }),
      );
      expect(event.startsAt.toISOString()).toBe(
        '2026-12-21T10:00:00.000Z',
      );
    });

    it('rejects a duplicate event code with 409', async () => {
      await service.createEvent(validInput());
      await expect(service.createEvent(validInput())).rejects.toThrow(
        EventCodeAlreadyExistsError,
      );
    });

    it.each([
      ['empty eventCode', { eventCode: '  ' }],
      ['empty name', { name: '' }],
      ['empty venue', { venue: '' }],
      ['unknown category', { category: 'opera' as EventCategory }],
      ['invalid startsAt', { startsAt: 'not-a-date' }],
      ['negative price', { ticketPricePaise: -1 }],
      ['fractional price', { ticketPricePaise: 10.5 }],
      ['negative seats', { seatsAvailable: -1 }],
      ['fractional seats', { seatsAvailable: 2.5 }],
    ])('rejects %s with a validation error', async (_label, bad) => {
      const err = await service
        .createEvent(validInput(bad as Partial<CreateEventInput>))
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).details.length).toBeGreaterThan(
        0,
      );
      expect(store.events.size).toBe(0);
    });

    it('allows a free, sold-out event (price 0, seats 0)', async () => {
      const event = await service.createEvent(
        validInput({ ticketPricePaise: 0, seatsAvailable: 0 }),
      );
      expect(event.ticketPricePaise).toBe(0);
      expect(event.seatsAvailable).toBe(0);
    });
  });

  describe('getEvent', () => {
    it('returns the event by id', async () => {
      const created = await service.createEvent(validInput());
      await expect(service.getEvent(created.id)).resolves.toEqual(
        created,
      );
    });

    it('throws 404 for an unknown id', async () => {
      await expect(service.getEvent('missing')).rejects.toThrow(
        EventNotFoundError,
      );
    });
  });

  describe('updateEvent', () => {
    it('updates fields and advances updatedAt', async () => {
      const created = await service.createEvent(validInput());
      clock.set(new Date('2026-12-10T13:00:00.000Z'));
      const updated = await service.updateEvent(created.id, {
        name: 'Hyderabad Rock Fest II',
        ticketPricePaise: 89900,
      });
      expect(updated.name).toBe('Hyderabad Rock Fest II');
      expect(updated.ticketPricePaise).toBe(89900);
      expect(updated.eventCode).toBe('CON-101');
      expect(updated.updatedAt.toISOString()).toBe(
        '2026-12-10T13:00:00.000Z',
      );
      expect(updated.createdAt).toEqual(NOW);
    });

    it('allows keeping the event’s own code', async () => {
      const created = await service.createEvent(validInput());
      const updated = await service.updateEvent(created.id, {
        eventCode: 'CON-101',
        venue: 'New Arena',
      });
      expect(updated.venue).toBe('New Arena');
    });

    it('rejects changing to another event’s code with 409', async () => {
      await service.createEvent(validInput());
      const other = await service.createEvent(
        validInput({ eventCode: 'CNF-202' }),
      );
      await expect(
        service.updateEvent(other.id, { eventCode: 'CON-101' }),
      ).rejects.toThrow(EventCodeAlreadyExistsError);
    });

    it('rejects seatsAvailable in the update payload with 400', async () => {
      const created = await service.createEvent(validInput());
      await expect(
        service.updateEvent(created.id, { seatsAvailable: 500 }),
      ).rejects.toThrow(SeatsUpdateNotAllowedError);
      expect(store.events.get(created.id)?.seatsAvailable).toBe(240);
    });

    it('throws 404 for an unknown id', async () => {
      await expect(
        service.updateEvent('missing', { name: 'X' }),
      ).rejects.toThrow(EventNotFoundError);
    });

    it('rejects invalid field values with a validation error', async () => {
      const created = await service.createEvent(validInput());
      await expect(
        service.updateEvent(created.id, { ticketPricePaise: -5 }),
      ).rejects.toThrow(ValidationError);
    });
  });

  describe('deleteEvent', () => {
    it('deletes an event with no bookings', async () => {
      const created = await service.createEvent(validInput());
      await service.deleteEvent(created.id);
      expect(store.events.size).toBe(0);
    });

    it('throws 404 for an unknown id', async () => {
      await expect(service.deleteEvent('missing')).rejects.toThrow(
        EventNotFoundError,
      );
    });

    it('rejects deletion when confirmed bookings exist (409)', async () => {
      const created = await service.createEvent(validInput());
      store.bookings.set('b-1', {
        id: 'b-1',
        userId: 'u-1',
        eventId: created.id,
        tickets: 2,
        totalPricePaise: 159800,
        bookedAt: NOW,
        status: BookingStatus.CONFIRMED,
        cancelledAt: null,
      });
      await expect(service.deleteEvent(created.id)).rejects.toThrow(
        EventHasConfirmedBookingsError,
      );
      expect(store.events.size).toBe(1);
    });

    it('allows deletion when only cancelled bookings exist', async () => {
      const created = await service.createEvent(validInput());
      store.bookings.set('b-1', {
        id: 'b-1',
        userId: 'u-1',
        eventId: created.id,
        tickets: 2,
        totalPricePaise: 159800,
        bookedAt: NOW,
        status: BookingStatus.CANCELLED,
        cancelledAt: NOW,
      });
      await service.deleteEvent(created.id);
      expect(store.events.size).toBe(0);
    });
  });
});
