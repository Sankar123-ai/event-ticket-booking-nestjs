import { Booking } from '../common/domain-types';

/** Persistence port for bookings (Prisma implementation in Phase 3). */
export interface BookingsRepository {
  create(booking: Booking): Promise<Booking>;
  findById(id: string): Promise<Booking | null>;
  /** The user's bookings, newest first. */
  findByUserId(userId: string): Promise<Booking[]>;
  markCancelled(id: string, cancelledAt: Date): Promise<Booking>;
}
