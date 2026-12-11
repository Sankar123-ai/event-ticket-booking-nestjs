import { Event, EventCategory, Page } from '../common/domain-types';

export interface EventSearchFilters {
  /** Matches event name or event code, case-insensitive. */
  q?: string;
  /** Case-insensitive substring match on venue. */
  venue?: string;
  category?: EventCategory;
  dateFrom?: Date;
  dateTo?: Date;
  minPricePaise?: number;
  maxPricePaise?: number;
}

export interface Pagination {
  page: number;
  limit: number;
}

/**
 * Persistence port for events. Services depend on this interface
 * only; Phase 3 provides the Prisma implementation, unit tests
 * provide an in-memory fake with identical semantics.
 */
export interface EventsRepository {
  create(event: Event): Promise<Event>;
  findById(id: string): Promise<Event | null>;
  /** Batch lookup for summary enrichment; missing ids are omitted. */
  findByIds(ids: string[]): Promise<Event[]>;
  findByCode(eventCode: string): Promise<Event | null>;
  update(event: Event): Promise<Event>;
  delete(id: string): Promise<void>;
  /**
   * Upcoming events only (startsAt > now), sorted by startsAt
   * ascending, filtered and paginated.
   */
  listUpcoming(
    now: Date,
    filters: EventSearchFilters,
    pagination: Pagination,
  ): Promise<Page<Event>>;
  /**
   * Atomically adds seats and returns the updated event, so
   * callers never read-modify-write the seat count themselves.
   */
  incrementSeats(id: string, tickets: number, updatedAt: Date): Promise<Event>;
  hasConfirmedBookings(eventId: string): Promise<boolean>;
  /**
   * Total bookings ever made for the event, confirmed and
   * cancelled alike. Deletion is blocked while this is non-zero
   * so booking history is never erased.
   */
  countBookingsForEvent(eventId: string): Promise<number>;
}
