import { Booking, BookingStatus } from '../../src/common/domain-types';
import { BookingsRepository } from '../../src/bookings/bookings.repository';
import { clone, FakeStore } from './fake-store';

/** In-memory BookingsRepository with database-faithful semantics. */
export class InMemoryBookingsRepository implements BookingsRepository {
  constructor(private readonly store: FakeStore) {}

  async createWithSeatDecrement(booking: Booking): Promise<boolean> {
    const event = this.store.events.get(booking.eventId);
    // Check, decrement and insert happen together, mirroring the
    // conditional UPDATE + INSERT transaction in Prisma.
    if (!event || event.seatsAvailable < booking.tickets) return false;
    event.seatsAvailable -= booking.tickets;
    this.store.bookings.set(booking.id, clone(booking));
    return true;
  }

  async findById(id: string): Promise<Booking | null> {
    const found = this.store.bookings.get(id);
    return found ? clone(found) : null;
  }

  async findByUserId(userId: string): Promise<Booking[]> {
    return [...this.store.bookings.values()]
      .filter((booking) => booking.userId === userId)
      .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime())
      .map((booking) => clone(booking));
  }

  async cancelWithSeatRestore(
    booking: Booking,
    cancelledAt: Date,
  ): Promise<Booking> {
    const stored = this.store.bookings.get(booking.id);
    if (!stored) throw new Error(`Booking ${booking.id} not in fake store`);
    stored.status = BookingStatus.CANCELLED;
    stored.cancelledAt = new Date(cancelledAt.getTime());
    const event = this.store.events.get(booking.eventId);
    if (event) event.seatsAvailable += booking.tickets;
    return clone(stored);
  }
}
