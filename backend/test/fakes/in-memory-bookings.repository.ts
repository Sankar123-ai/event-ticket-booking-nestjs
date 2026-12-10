import {
  Booking,
  BookingStatus,
} from '../../src/common/domain-types';
import { BookingsRepository } from '../../src/bookings/bookings.repository';
import { clone, FakeStore } from './fake-store';

/** In-memory BookingsRepository with database-faithful semantics. */
export class InMemoryBookingsRepository implements BookingsRepository {
  constructor(private readonly store: FakeStore) {}

  async create(booking: Booking): Promise<Booking> {
    this.store.bookings.set(booking.id, clone(booking));
    return clone(booking);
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

  async markCancelled(
    id: string,
    cancelledAt: Date,
  ): Promise<Booking> {
    const booking = this.store.bookings.get(id);
    if (!booking) throw new Error(`Booking ${id} not in fake store`);
    booking.status = BookingStatus.CANCELLED;
    booking.cancelledAt = new Date(cancelledAt.getTime());
    return clone(booking);
  }
}
