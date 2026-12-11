import { FakeClock } from '../common/clock';
import { EventCategory, BookingStatus } from '../common/domain-types';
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
      expect(event.startsAt.toISOString()).toBe('2026-12-20T18:00:00.000Z');
      expect(event.createdAt).toEqual(NOW);
      expect(event.updatedAt).toEqual(NOW);
      expect(store.events.get('id-1')?.name).toBe('Hyderabad Rock Fest');
    });

    it('accepts a Date instance for startsAt', async () => {
      const event = await service.createEvent(
        validInput({ startsAt: new Date('2026-12-21T10:00:00.000Z') }),
      );
      expect(event.startsAt.toISOString()).toBe('2026-12-21T10:00:00.000Z');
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
      expect((err as ValidationError).details.length).toBeGreaterThan(0);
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
      await expect(service.getEvent(created.id)).resolves.toEqual(created);
    });

    it('throws 404 for an unknown id', async () => {
      await expect(service.getEvent('missing')).rejects.toThrow(
        EventNotFoundError,
      );
    });
  });

  describe('getEventsByIds', () => {
    it('returns a map of the events that exist, keyed by id', async () => {
      const first = await service.createEvent(validInput());
      const second = await service.createEvent(
        validInput({ eventCode: 'CNF-202' }),
      );
      const byId = await service.getEventsByIds([
        first.id,
        second.id,
        'missing',
      ]);
      expect(byId.get(first.id)?.eventCode).toBe('CON-101');
      expect(byId.get(second.id)?.eventCode).toBe('CNF-202');
      expect(byId.has('missing')).toBe(false);
      expect(byId.size).toBe(2);
    });

    it('returns an empty map for no ids', async () => {
      await expect(service.getEventsByIds([])).resolves.toEqual(new Map());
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
      expect(updated.updatedAt.toISOString()).toBe('2026-12-10T13:00:00.000Z');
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

    it('rejects deletion when only cancelled bookings exist (409, history preserved)', async () => {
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
      // Cancelled bookings are still booking history: deleting
      // the event must not erase them (and must not fall through
      // to a database foreign-key error in production).
      await expect(service.deleteEvent(created.id)).rejects.toMatchObject({
        httpStatus: 409,
      });
      await expect(service.deleteEvent(created.id)).rejects.toThrow(
        /booking history/i,
      );
      expect(store.events.size).toBe(1);
      expect(store.bookings.size).toBe(1);
    });
  });

  describe('listUpcomingEvents', () => {
    beforeEach(async () => {
      await service.createEvent(
        validInput({
          eventCode: 'PAST-1',
          startsAt: '2026-12-09T18:00:00.000Z',
        }),
      );
      await service.createEvent(
        validInput({
          eventCode: 'LATE-1',
          startsAt: '2026-12-25T18:00:00.000Z',
        }),
      );
      await service.createEvent(
        validInput({
          eventCode: 'SOON-1',
          startsAt: '2026-12-12T18:00:00.000Z',
        }),
      );
    });

    it('returns upcoming events only, sorted by start time', async () => {
      const page = await service.listUpcomingEvents();
      expect(page.data.map((e) => e.eventCode)).toEqual(['SOON-1', 'LATE-1']);
      expect(page.total).toBe(2);
      expect(page.page).toBe(1);
      expect(page.limit).toBe(12);
    });

    it('paginates with page and limit', async () => {
      const page = await service.listUpcomingEvents({
        page: 2,
        limit: 1,
      });
      expect(page.data.map((e) => e.eventCode)).toEqual(['LATE-1']);
      expect(page.total).toBe(2);
      expect(page.page).toBe(2);
      expect(page.limit).toBe(1);
    });

    it('rejects invalid pagination', async () => {
      await expect(service.listUpcomingEvents({ page: 0 })).rejects.toThrow(
        ValidationError,
      );
      await expect(service.listUpcomingEvents({ limit: 51 })).rejects.toThrow(
        ValidationError,
      );
      await expect(service.listUpcomingEvents({ limit: 1.5 })).rejects.toThrow(
        ValidationError,
      );
    });
  });

  describe('searchEvents', () => {
    beforeEach(async () => {
      await service.createEvent(
        validInput({
          eventCode: 'CON-101',
          name: 'Hyderabad Rock Fest',
          venue: 'Hyderabad Arena',
          category: EventCategory.CONCERT,
          startsAt: '2026-12-20T18:00:00.000Z',
          ticketPricePaise: 79900,
        }),
      );
      await service.createEvent(
        validInput({
          eventCode: 'CNF-202',
          name: 'DevCraft India Conference',
          venue: 'HICC Convention Centre',
          category: EventCategory.CONFERENCE,
          startsAt: '2026-12-19T09:00:00.000Z',
          ticketPricePaise: 249900,
        }),
      );
      await service.createEvent(
        validInput({
          eventCode: 'THR-404',
          name: 'A Midsummer Night Play',
          venue: 'Ravindra Bharathi',
          category: EventCategory.THEATRE,
          startsAt: '2026-12-17T19:00:00.000Z',
          ticketPricePaise: 35000,
        }),
      );
      await service.createEvent(
        validInput({
          eventCode: 'OLD-999',
          name: 'Yesterday Rock Show',
          startsAt: '2026-12-01T18:00:00.000Z',
        }),
      );
    });

    it('matches q against name and code, case-insensitively', async () => {
      const byName = await service.searchEvents({ q: 'rock fest' });
      expect(byName.data.map((e) => e.eventCode)).toEqual(['CON-101']);
      const byCode = await service.searchEvents({ q: 'cnf-202' });
      expect(byCode.data.map((e) => e.eventCode)).toEqual(['CNF-202']);
    });

    it('filters by venue substring, case-insensitively', async () => {
      const page = await service.searchEvents({ venue: 'hicc' });
      expect(page.data.map((e) => e.eventCode)).toEqual(['CNF-202']);
    });

    it('filters by category', async () => {
      const page = await service.searchEvents({
        category: EventCategory.THEATRE,
      });
      expect(page.data.map((e) => e.eventCode)).toEqual(['THR-404']);
    });

    it('filters by date range and price range', async () => {
      const byDate = await service.searchEvents({
        dateFrom: '2026-12-19T00:00:00.000Z',
        dateTo: '2026-12-21T00:00:00.000Z',
      });
      expect(byDate.data.map((e) => e.eventCode)).toEqual([
        'CNF-202',
        'CON-101',
      ]);
      const byPrice = await service.searchEvents({
        minPricePaise: 50000,
        maxPricePaise: 100000,
      });
      expect(byPrice.data.map((e) => e.eventCode)).toEqual(['CON-101']);
    });

    it('combines filters and never returns past events', async () => {
      const page = await service.searchEvents({ q: 'rock' });
      expect(page.data.map((e) => e.eventCode)).toEqual(['CON-101']);
      const none = await service.searchEvents({
        category: EventCategory.CONCERT,
        venue: 'HICC',
      });
      expect(none.total).toBe(0);
    });

    it('rejects invalid filters', async () => {
      await expect(
        service.searchEvents({ category: 'opera' as EventCategory }),
      ).rejects.toThrow(ValidationError);
      await expect(
        service.searchEvents({
          minPricePaise: 200000,
          maxPricePaise: 100000,
        }),
      ).rejects.toThrow(ValidationError);
      await expect(
        service.searchEvents({ dateFrom: 'not-a-date' }),
      ).rejects.toThrow(ValidationError);
      await expect(
        service.searchEvents({
          dateFrom: '2026-12-21T00:00:00.000Z',
          dateTo: '2026-12-19T00:00:00.000Z',
        }),
      ).rejects.toThrow(ValidationError);
    });
  });

  describe('addSeats', () => {
    it('increases seatsAvailable and advances updatedAt', async () => {
      const created = await service.createEvent(validInput());
      clock.set(new Date('2026-12-10T14:00:00.000Z'));
      const updated = await service.addSeats(created.id, 50);
      expect(updated.seatsAvailable).toBe(290);
      expect(updated.updatedAt.toISOString()).toBe('2026-12-10T14:00:00.000Z');
    });

    it.each([0, -5, 2.5, '50', undefined])(
      'rejects invalid seats value %p',
      async (seats) => {
        const created = await service.createEvent(validInput());
        await expect(
          service.addSeats(created.id, seats as number),
        ).rejects.toThrow();
        expect(store.events.get(created.id)?.seatsAvailable).toBe(240);
      },
    );

    it('throws 404 for an unknown event', async () => {
      await expect(service.addSeats('missing', 10)).rejects.toThrow(
        EventNotFoundError,
      );
    });
  });
});
