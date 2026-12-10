import type {
  AuthResponse,
  Booking,
  CreateEventPayload,
  EventItem,
  PagedEvents,
  SearchParams,
  UpdateEventPayload,
} from './types';

/**
 * The single API client module. Every component talks to the
 * backend through these typed functions, and every component
 * test mocks this module — fetch is never mocked in components.
 *
 * Responsibilities: base URL + /api prefix, bearer token from
 * sessionStorage, backend error-envelope parsing into ApiError,
 * and 401 handling (clear the session, notify the auth layer so
 * the app logs out and route guards redirect to /login).
 */

export const SESSION_KEY = 'eventhub.session';

const API_BASE = `${import.meta.env.VITE_API_URL ?? 'http://localhost:4000'}/api`;

export class ApiError extends Error {
  readonly code: string;
  readonly details: string[];
  readonly status: number;

  constructor(code: string, message: string, details: string[], status: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/** AuthContext registers here so a 401 anywhere logs the app out. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

function readToken(): string | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { accessToken?: unknown };
    return typeof parsed.accessToken === 'string' ? parsed.accessToken : null;
  } catch {
    return null;
  }
}

interface ErrorEnvelope {
  error?: { code?: string; message?: string; details?: string[] };
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  };
  const token = readToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      'NETWORK_ERROR',
      'Could not reach the server. Check your connection and try again.',
      [],
      0,
    );
  }

  if (response.status === 401) {
    sessionStorage.removeItem(SESSION_KEY);
    unauthorizedHandler?.();
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const body = (await response.json().catch(() => null)) as
    | (T & ErrorEnvelope)
    | null;

  if (!response.ok) {
    const error = body?.error;
    throw new ApiError(
      error?.code ?? 'UNKNOWN_ERROR',
      error?.message ?? `Request failed with status ${response.status}`,
      error?.details ?? [],
      response.status,
    );
  }

  return body as T;
}

function toQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export const authApi = {
  register(payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    return request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const eventsApi = {
  list(page = 1, limit = 12): Promise<PagedEvents> {
    return request(`/events${toQuery({ page, limit })}`);
  },

  search(params: SearchParams): Promise<PagedEvents> {
    return request(`/events/search${toQuery({ ...params })}`);
  },

  create(payload: CreateEventPayload): Promise<EventItem> {
    return request('/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: UpdateEventPayload): Promise<EventItem> {
    return request(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  remove(id: string): Promise<void> {
    return request(`/events/${id}`, { method: 'DELETE' });
  },

  book(id: string, tickets: number): Promise<Booking> {
    return request(`/events/${id}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    });
  },

  addSeats(id: string, seats: number): Promise<EventItem> {
    return request(`/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    });
  },
};

export const bookingsApi = {
  listMine(): Promise<Booking[]> {
    return request('/bookings/me');
  },

  cancel(id: string): Promise<Booking> {
    return request(`/bookings/${id}/cancel`, { method: 'POST' });
  },
};
