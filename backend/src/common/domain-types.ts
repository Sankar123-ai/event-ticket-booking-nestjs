/**
 * Core domain types shared by services and repositories.
 *
 * Money is integer paise everywhere in the backend (never floats);
 * the frontend converts to rupees only at the UI edge. Dates are
 * stored and compared in UTC and serialised as ISO 8601.
 */

export enum EventCategory {
  CONCERT = 'concert',
  CONFERENCE = 'conference',
  SPORTS = 'sports',
  THEATRE = 'theatre',
}

export enum Role {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

export enum BookingStatus {
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPricePaise: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
}

/** A user as exposed outside the service layer — never carries the hash. */
export type PublicUser = Omit<User, 'passwordHash'>;

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  /** Price snapshot: ticketPricePaise at booking time × tickets. */
  totalPricePaise: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
}

export interface Page<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}
