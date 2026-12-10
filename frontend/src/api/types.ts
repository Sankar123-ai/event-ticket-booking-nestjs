/**
 * API contract types, mirroring the backend DTOs exactly.
 * Money is integer paise; dates are ISO 8601 UTC strings.
 */

export type Role = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export const EVENT_CATEGORIES: EventCategory[] = [
  'concert',
  'conference',
  'sports',
  'theatre',
];

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPricePaise: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface PagedEvents {
  data: EventItem[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPricePaise: number;
  seatsAvailable: number;
}

/** Update never carries seatsAvailable (backend seat policy). */
export type UpdateEventPayload = Omit<CreateEventPayload, 'seatsAvailable'>;

export interface SearchParams {
  q?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: string;
  dateTo?: string;
  /** Paise, like every money value at the API edge. */
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
}

export interface EventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  startsAt: string;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPricePaise: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  event: EventSummary;
}
