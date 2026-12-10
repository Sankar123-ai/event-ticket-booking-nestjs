import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  authApi,
  bookingsApi,
  eventsApi,
  setUnauthorizedHandler,
} from './client';

const session = {
  accessToken: 'token-123',
  user: {
    id: 'u1',
    name: 'Demo User',
    email: 'user@eventhub.local',
    role: 'USER',
    createdAt: '2026-12-01T00:00:00.000Z',
  },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api client', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    setUnauthorizedHandler(null);
  });

  it('attaches the bearer token from sessionStorage', async () => {
    sessionStorage.setItem('eventhub.session', JSON.stringify(session));
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: [], total: 0, page: 1, limit: 12 }));
    vi.stubGlobal('fetch', fetchMock);

    await eventsApi.list(1, 12);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/api/events?page=1&limit=12');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer token-123',
    );
  });

  it('builds search query params, skipping empty values', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: [], total: 0, page: 2, limit: 12 }));
    vi.stubGlobal('fetch', fetchMock);

    await eventsApi.search({
      q: 'rock',
      category: 'concert',
      minPrice: 10000,
      page: 2,
      limit: 12,
    });

    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toContain('/api/events/search?');
    expect(url).toContain('q=rock');
    expect(url).toContain('category=concert');
    expect(url).toContain('minPrice=10000');
    expect(url).not.toContain('venue=');
    expect(url).not.toContain('maxPrice=');
  });

  it('parses the backend error envelope into ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: 'EVENT_CODE_ALREADY_EXISTS',
              message: 'An event with code "CON-101" already exists',
              details: [],
            },
          },
          409,
        ),
      ),
    );

    await expect(
      eventsApi.create({
        eventCode: 'CON-101',
        name: 'Gig',
        venue: 'Arena',
        category: 'concert',
        startsAt: '2027-01-20T18:00:00.000Z',
        ticketPricePaise: 79900,
        seatsAvailable: 10,
      }),
    ).rejects.toMatchObject({
      code: 'EVENT_CODE_ALREADY_EXISTS',
      status: 409,
      message: 'An event with code "CON-101" already exists',
    });
  });

  it('clears the session and notifies on 401', async () => {
    sessionStorage.setItem('eventhub.session', JSON.stringify(session));
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: 'UNAUTHORIZED',
              message: 'Invalid or expired token',
              details: [],
            },
          },
          401,
        ),
      ),
    );

    await expect(bookingsApi.listMine()).rejects.toBeInstanceOf(ApiError);
    expect(sessionStorage.getItem('eventhub.session')).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('sends login credentials as JSON without a token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(session));
    vi.stubGlobal('fetch', fetchMock);

    const result = await authApi.login({
      email: 'user@eventhub.local',
      password: 'User@12345',
    });

    expect(result.accessToken).toBe('token-123');
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      email: 'user@eventhub.local',
      password: 'User@12345',
    });
    expect(
      (init.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
  });

  it('treats a network failure as a NETWORK_ERROR ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('down')));

    await expect(eventsApi.list(1, 12)).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      status: 0,
    });
  });
});
