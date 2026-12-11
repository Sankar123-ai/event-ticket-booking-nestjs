import { BookingStatus, Event, Page } from '../../src/common/domain-types';
import {
  EventSearchFilters,
  EventsRepository,
  Pagination,
} from '../../src/events/events.repository';
import { clone, FakeStore } from './fake-store';

/** In-memory EventsRepository with database-faithful semantics. */
export class InMemoryEventsRepository implements EventsRepository {
  constructor(private readonly store: FakeStore) {}

  async create(event: Event): Promise<Event> {
    this.store.events.set(event.id, clone(event));
    return clone(event);
  }

  async findById(id: string): Promise<Event | null> {
    const found = this.store.events.get(id);
    return found ? clone(found) : null;
  }

  async findByIds(ids: string[]): Promise<Event[]> {
    return ids
      .map((id) => this.store.events.get(id))
      .filter((event): event is Event => event !== undefined)
      .map((event) => clone(event));
  }

  async findByCode(eventCode: string): Promise<Event | null> {
    for (const event of this.store.events.values()) {
      if (event.eventCode === eventCode) return clone(event);
    }
    return null;
  }

  async update(event: Event): Promise<Event> {
    this.store.events.set(event.id, clone(event));
    return clone(event);
  }

  async delete(id: string): Promise<void> {
    this.store.events.delete(id);
  }

  async listUpcoming(
    now: Date,
    filters: EventSearchFilters,
    pagination: Pagination,
  ): Promise<Page<Event>> {
    const matching = [...this.store.events.values()]
      .filter((event) => event.startsAt.getTime() > now.getTime())
      .filter((event) => matchesFilters(event, filters))
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    const start = (pagination.page - 1) * pagination.limit;
    return {
      data: matching
        .slice(start, start + pagination.limit)
        .map((event) => clone(event)),
      total: matching.length,
      page: pagination.page,
      limit: pagination.limit,
    };
  }

  async incrementSeats(
    id: string,
    tickets: number,
    updatedAt: Date,
  ): Promise<Event> {
    const event = this.store.events.get(id);
    if (!event) throw new Error(`Event ${id} not in fake store`);
    event.seatsAvailable += tickets;
    event.updatedAt = new Date(updatedAt.getTime());
    return clone(event);
  }

  async hasConfirmedBookings(eventId: string): Promise<boolean> {
    for (const booking of this.store.bookings.values()) {
      if (
        booking.eventId === eventId &&
        booking.status === BookingStatus.CONFIRMED
      ) {
        return true;
      }
    }
    return false;
  }

  async countBookingsForEvent(eventId: string): Promise<number> {
    let count = 0;
    for (const booking of this.store.bookings.values()) {
      if (booking.eventId === eventId) count += 1;
    }
    return count;
  }
}

function matchesFilters(event: Event, filters: EventSearchFilters): boolean {
  if (filters.q) {
    const q = filters.q.toLowerCase();
    const inName = event.name.toLowerCase().includes(q);
    const inCode = event.eventCode.toLowerCase().includes(q);
    if (!inName && !inCode) return false;
  }
  if (
    filters.venue &&
    !event.venue.toLowerCase().includes(filters.venue.toLowerCase())
  ) {
    return false;
  }
  if (filters.category && event.category !== filters.category) {
    return false;
  }
  if (
    filters.dateFrom &&
    event.startsAt.getTime() < filters.dateFrom.getTime()
  ) {
    return false;
  }
  if (filters.dateTo && event.startsAt.getTime() > filters.dateTo.getTime()) {
    return false;
  }
  if (
    filters.minPricePaise !== undefined &&
    event.ticketPricePaise < filters.minPricePaise
  ) {
    return false;
  }
  if (
    filters.maxPricePaise !== undefined &&
    event.ticketPricePaise > filters.maxPricePaise
  ) {
    return false;
  }
  return true;
}
