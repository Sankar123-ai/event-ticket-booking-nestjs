import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, setUnauthorizedHandler } from '../api/client';
import { AuthProvider } from './AuthContext';
import { useAuth } from './auth-context';

vi.mock('../api/client', () => {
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
    eventsApi: {},
    bookingsApi: {},
  };
});

const authResponse = {
  accessToken: 'token-abc',
  user: {
    id: 'u1',
    name: 'Demo User',
    email: 'user@eventhub.local',
    role: 'USER' as const,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
};

function Probe() {
  const { user, isAdmin, login, logout } = useAuth();
  return (
    <div>
      <p>{user ? `Signed in as ${user.name}` : 'Signed out'}</p>
      <p>{isAdmin ? 'admin' : 'not-admin'}</p>
      <button onClick={() => void login('user@eventhub.local', 'User@12345')}>
        Log in
      </button>
      <button onClick={logout}>Log out</button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('starts signed out when sessionStorage is empty', () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByText('Signed out')).toBeInTheDocument();
  });

  it('login stores the session in sessionStorage and exposes the user', async () => {
    vi.mocked(authApi.login).mockResolvedValue(authResponse);
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Signed in as Demo User')).toBeInTheDocument();
    expect(screen.getByText('not-admin')).toBeInTheDocument();
    const stored = JSON.parse(sessionStorage.getItem('eventhub.session') ?? '{}');
    expect(stored.accessToken).toBe('token-abc');
    expect(stored.user.email).toBe('user@eventhub.local');
  });

  it('restores a stored session on mount and derives isAdmin from role', () => {
    sessionStorage.setItem(
      'eventhub.session',
      JSON.stringify({
        accessToken: 't',
        user: { ...authResponse.user, role: 'ADMIN' },
      }),
    );
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByText('Signed in as Demo User')).toBeInTheDocument();
    expect(screen.getByText('admin')).toBeInTheDocument();
  });

  it('logout clears the stored session', async () => {
    sessionStorage.setItem('eventhub.session', JSON.stringify(authResponse));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(screen.getByText('Signed out')).toBeInTheDocument();
    expect(sessionStorage.getItem('eventhub.session')).toBeNull();
  });

  it('a 401 notification from the API client signs the user out', async () => {
    sessionStorage.setItem('eventhub.session', JSON.stringify(authResponse));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByText('Signed in as Demo User')).toBeInTheDocument();

    const handler = vi.mocked(setUnauthorizedHandler).mock.calls.at(-1)?.[0];
    expect(handler).toBeTypeOf('function');
    handler?.();

    await waitFor(() =>
      expect(screen.getByText('Signed out')).toBeInTheDocument(),
    );
  });

  it('ignores a corrupt stored session instead of crashing', () => {
    sessionStorage.setItem('eventhub.session', 'not-json{');
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByText('Signed out')).toBeInTheDocument();
  });
});
