import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthContext';
import { AdminRoute, ProtectedRoute } from './guards';

vi.mock('../api/client', () => {
  class ApiError extends Error {
    code = 'X';
    details: string[] = [];
    status = 0;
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

function renderRoutes(initialPath: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/login" element={<p>Login page</p>} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <p>Dashboard</p>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <p>Admin panel</p>
              </AdminRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

function storeSession(role: 'USER' | 'ADMIN') {
  sessionStorage.setItem(
    'eventhub.session',
    JSON.stringify({
      accessToken: 't',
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

describe('route guards', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('redirects unauthenticated users from protected routes to /login', () => {
    renderRoutes('/');
    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
  });

  it('renders protected content for an authenticated user', () => {
    storeSession('USER');
    renderRoutes('/');
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('blocks USER role from admin routes', () => {
    storeSession('USER');
    renderRoutes('/admin');
    expect(screen.queryByText('Admin panel')).not.toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('allows ADMIN role into admin routes', () => {
    storeSession('ADMIN');
    renderRoutes('/admin');
    expect(screen.getByText('Admin panel')).toBeInTheDocument();
  });

  it('redirects unauthenticated users from admin routes to /login', () => {
    renderRoutes('/admin');
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });
});
