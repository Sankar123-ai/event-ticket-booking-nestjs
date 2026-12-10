import { Booking } from '../common/domain-types';

/** Persistence port for bookings (Prisma implementation in Phase 3). */
export interface BookingsRepository {
  /**
   * Atomically decrements the event's seats and inserts the
   * booking — one transaction in the Prisma implementation
   * (conditional UPDATE ... WHERE seats >= tickets, then INSERT).
   * Returns false, changing nothing, when seats are insufficient.
   * This is the oversell guard: check-and-decrement must never
   * be split across two calls.
   */
  createWithSeatDecrement(booking: Booking): Promise<boolean>;
  findById(id: string): Promise<Booking | null>;
  /** The user's bookings, newest first. */
  findByUserId(userId: string): Promise<Booking[]>;
  /**
   * Atomically marks the booking cancelled and returns its
   * tickets to the event's seats, so a repeated cancel can
   * never restore the same seats twice.
   */
  cancelWithSeatRestore(
    booking: Booking,
    cancelledAt: Date,
  ): Promise<Booking>;
}
