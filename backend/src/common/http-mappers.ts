import { Booking, Event, PublicUser } from './domain-types';

/**
 * Domain -> HTTP response mapping. Dates serialise as ISO 8601
 * UTC; the password hash can never appear because PublicUser
 * excludes it at the type level.
 */
export function toUserResponse(user: PublicUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toEventResponse(event: Event) {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    ticketPricePaise: event.ticketPricePaise,
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export interface EventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  startsAt: string;
}

export function toEventSummary(event: Event): EventSummary {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    startsAt: event.startsAt.toISOString(),
  };
}

export function toBookingResponse(
  booking: Booking,
  event: Event | EventSummary,
) {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPricePaise: booking.totalPricePaise,
    bookedAt: booking.bookedAt.toISOString(),
    status: booking.status,
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
    event: 'ticketPricePaise' in event ? toEventSummary(event) : event,
  };
}
