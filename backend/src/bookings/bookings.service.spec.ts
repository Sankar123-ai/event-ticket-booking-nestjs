import { FakeClock } from '../common/clock';
import {
  Booking,
  BookingStatus,
  Event,
  EventCategory,
} from '../common/domain-types';
import {
  BookingAlreadyCancelledError,
  BookingNotFoundError,
  EventAlreadyStartedError,
  EventNotFoundError,
  InsufficientSeatsError,
  InvalidTicketCountError,
  NotBookingOwnerError,
} from '../common/domain-exceptions';
import { FakeStore } from '../../test/fakes/fake-store';
import { InMemoryBookingsRepository } from '../../test/fakes/in-memory-bookings.repository';
import { InMemoryEventsRepository } from '../../test/fakes/in-memory-events.repository';
import { SequentialIdGenerator } from '../../test/fakes/sequential-id-generator';
import { BookingsService } from './bookings.service';

const NOW = new Date('2026-12-10T12:00:00.000Z');

function seedEvent(store: FakeStore, overrides: Partial<Event> = {}): Event {
  const event: Event = {
    id: 'event-1',
    eventCode: 'CON-101',
    name: 'Hyderabad Rock Fest',
    venue: 'Hyderabad Arena',
    category: EventCategory.CONCERT,
    startsAt: new Date('2026-12-20T18:00:00.000Z'),
    ticketPricePaise: 79900,
    seatsAvailable: 10,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
  store.events.set(event.id, event);
  return event;
}

describe('BookingsService', () => {
  let store: FakeStore;
  let clock: FakeClock;
  let service: BookingsService;

  beforeEach(() => {
    store = new FakeStore();
    clock = new FakeClock(NOW);
    service = new BookingsService(
      new InMemoryBookingsRepository(store),
      new InMemoryEventsRepository(store),
      clock,
      new SequentialIdGenerator(),
    );
  });

  describe('bookTickets', () => {
    it('books tickets: stores the booking and decrements seats', async () => {
      seedEvent(store);
      const booking = await service.bookTickets('user-1', 'event-1', 3);
      expect(booking.id).toBe('id-1');
      expect(booking.userId).toBe('user-1');
      expect(booking.eventId).toBe('event-1');
      expect(booking.tickets).toBe(3);
      expect(booking.totalPricePaise).toBe(239700);
      expect(booking.status).toBe(BookingStatus.CONFIRMED);
      expect(booking.bookedAt).toEqual(NOW);
      expect(booking.cancelledAt).toBeNull();
      expect(store.events.get('event-1')?.seatsAvailable).toBe(7);
    });

    it.each([0, -1, 1.5, '2', undefined, null, NaN])(
      'rejects invalid ticket count %p without changing seats',
      async (tickets) => {
        seedEvent(store);
        await expect(
          service.bookTickets('user-1', 'event-1', tickets as number),
        ).rejects.toThrow(InvalidTicketCountError);
        expect(store.events.get('event-1')?.seatsAvailable).toBe(10);
        expect(store.bookings.size).toBe(0);
      },
    );

    it('rejects booking more tickets than seats available (409), seats unchanged', async () => {
      seedEvent(store);
      await expect(
        service.bookTickets('user-1', 'event-1', 11),
      ).rejects.toThrow(InsufficientSeatsError);
      expect(store.events.get('event-1')?.seatsAvailable).toBe(10);
      expect(store.bookings.size).toBe(0);
    });

    it('allows booking exactly the remaining seats', async () => {
      seedEvent(store);
      await service.bookTickets('user-1', 'event-1', 10);
      expect(store.events.get('event-1')?.seatsAvailable).toBe(0);
      await expect(service.bookTickets('user-2', 'event-1', 1)).rejects.toThrow(
        InsufficientSeatsError,
      );
    });

    it('rejects booking an event that has already started (409)', async () => {
      seedEvent(store, {
        startsAt: new Date('2026-12-10T11:59:59.000Z'),
      });
      await expect(service.bookTickets('user-1', 'event-1', 1)).rejects.toThrow(
        EventAlreadyStartedError,
      );
      expect(store.events.get('event-1')?.seatsAvailable).toBe(10);
    });

    it('rejects booking at the exact start instant', async () => {
      seedEvent(store, { startsAt: NOW });
      await expect(service.bookTickets('user-1', 'event-1', 1)).rejects.toThrow(
        EventAlreadyStartedError,
      );
    });

    it('throws 404 for an unknown event', async () => {
      await expect(service.bookTickets('user-1', 'missing', 1)).rejects.toThrow(
        EventNotFoundError,
      );
    });

    it('rejects when the atomic decrement loses a race for the last seats', async () => {
      seedEvent(store);
      // Simulate a concurrent booking draining the seats between
      // the availability check and the transactional seat guard:
      // the repository's create-with-decrement reports the loss.
      const racingBookings = new InMemoryBookingsRepository(
        store,
      ) as InMemoryBookingsRepository & {
        createWithSeatDecrement: (booking: Booking) => Promise<boolean>;
      };
      racingBookings.createWithSeatDecrement = () => Promise.resolve(false);
      const racingService = new BookingsService(
        racingBookings,
        new InMemoryEventsRepository(store),
        clock,
        new SequentialIdGenerator(),
      );
      await expect(
        racingService.bookTickets('user-1', 'event-1', 2),
      ).rejects.toThrow(InsufficientSeatsError);
      expect(store.bookings.size).toBe(0);
      expect(store.events.get('event-1')?.seatsAvailable).toBe(10);
    });

    it('snapshots the price at booking time', async () => {
      seedEvent(store);
      const booking = await service.bookTickets('user-1', 'event-1', 2);
      const stored = store.events.get('event-1');
      if (stored) stored.ticketPricePaise = 99900;
      expect(booking.totalPricePaise).toBe(159800);
      expect(store.bookings.get(booking.id)?.totalPricePaise).toBe(159800);
    });
  });

  describe('cancelBooking', () => {
    async function bookThree(): Promise<string> {
      seedEvent(store);
      const booking = await service.bookTickets('user-1', 'event-1', 3);
      return booking.id;
    }

    it('cancels a booking and returns its seats', async () => {
      const bookingId = await bookThree();
      clock.set(new Date('2026-12-10T13:00:00.000Z'));
      const cancelled = await service.cancelBooking('user-1', bookingId);
      expect(cancelled.status).toBe(BookingStatus.CANCELLED);
      expect(cancelled.cancelledAt?.toISOString()).toBe(
        '2026-12-10T13:00:00.000Z',
      );
      expect(store.events.get('event-1')?.seatsAvailable).toBe(10);
    });

    it('forbids cancelling another user’s booking (403), seats unchanged', async () => {
      const bookingId = await bookThree();
      await expect(service.cancelBooking('user-2', bookingId)).rejects.toThrow(
        NotBookingOwnerError,
      );
      expect(store.events.get('event-1')?.seatsAvailable).toBe(7);
      expect(store.bookings.get(bookingId)?.status).toBe(
        BookingStatus.CONFIRMED,
      );
    });

    it('rejects cancelling the same booking twice (409)', async () => {
      const bookingId = await bookThree();
      await service.cancelBooking('user-1', bookingId);
      await expect(service.cancelBooking('user-1', bookingId)).rejects.toThrow(
        BookingAlreadyCancelledError,
      );
      expect(store.events.get('event-1')?.seatsAvailable).toBe(10);
    });

    it('rejects cancelling after the event has started (409)', async () => {
      const bookingId = await bookThree();
      clock.set(new Date('2026-12-20T18:00:00.000Z'));
      await expect(service.cancelBooking('user-1', bookingId)).rejects.toThrow(
        EventAlreadyStartedError,
      );
      expect(store.events.get('event-1')?.seatsAvailable).toBe(7);
    });

    it('throws 404 for an unknown booking', async () => {
      await expect(service.cancelBooking('user-1', 'missing')).rejects.toThrow(
        BookingNotFoundError,
      );
    });
  });

  describe('listMyBookings', () => {
    it('returns only the caller’s bookings, newest first', async () => {
      seedEvent(store);
      await service.bookTickets('user-1', 'event-1', 1);
      clock.set(new Date('2026-12-10T13:00:00.000Z'));
      await service.bookTickets('user-1', 'event-1', 2);
      await service.bookTickets('user-2', 'event-1', 1);
      const mine = await service.listMyBookings('user-1');
      expect(mine.map((b) => b.tickets)).toEqual([2, 1]);
      expect(mine.every((b) => b.userId === 'user-1')).toBe(true);
    });

    it('returns an empty list for a user with no bookings', async () => {
      await expect(service.listMyBookings('nobody')).resolves.toEqual([]);
    });
  });
});
