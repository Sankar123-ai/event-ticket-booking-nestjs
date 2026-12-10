import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eventsApi } from './api/client';
import App from './App';

// Replaces the Phase 1 scaffold smoke test: routing behaviour is
// now real, so the shell is verified through its routes instead.
vi.mock('./api/client', () => {
  class ApiError extends Error {
    code: string;
    details: string[];
    status: number;
    constructor(code: string, message: string, details: string[], status: number) {
      super(message);
      this.code = code;
      this.details = details;
      this.status = status;
    }
  }
  return {
    ApiError,
    SESSION_KEY: 'eventhub.session',
    setUnauthorizedHandler: vi.fn(),
    authApi: { login: vi.fn(), register: vi.fn() },
    eventsApi: { list: vi.fn(), search: vi.fn(), book: vi.fn() },
    bookingsApi: { listMine: vi.fn(), cancel: vi.fn() },
  };
});

function storeSession(role: 'USER' | 'ADMIN') {
  sessionStorage.setItem(
    'eventhub.session',
    JSON.stringify({
      accessToken: 'tok',
      user: {
        id: 'u1',
        name: 'Demo User',
        email: 'user@eventhub.local',
        role,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    }),
  );
}

describe('App routing', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    window.history.pushState({}, '', '/');
    vi.mocked(eventsApi.list).mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 12,
    });
  });

  it('sends unauthenticated visitors to the login page', async () => {
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: /welcome back/i }),
    ).toBeInTheDocument();
  });

  it('shows the dashboard and role-aware navbar for a signed-in user', async () => {
    storeSession('USER');
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: /find your next event/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
    expect(screen.getByText(/demo user/i)).toBeInTheDocument();
  });

  it('shows the Admin link for admins', async () => {
    storeSession('ADMIN');
    render(<App />);

    expect(
      await screen.findByRole('link', { name: /^admin$/i }),
    ).toBeInTheDocument();
  });

  it('logs out back to the login page', async () => {
    storeSession('USER');
    render(<App />);
    await screen.findByRole('heading', { name: /find your next event/i });

    await userEvent.click(screen.getByRole('button', { name: /log out/i }));

    expect(
      await screen.findByRole('heading', { name: /welcome back/i }),
    ).toBeInTheDocument();
    expect(sessionStorage.getItem('eventhub.session')).toBeNull();
  });
});
