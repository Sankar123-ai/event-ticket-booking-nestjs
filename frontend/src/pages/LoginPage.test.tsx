import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi } from '../api/client';
import { AuthProvider } from '../auth/AuthContext';
import LoginPage from './LoginPage';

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

function renderLogin() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<p>Dashboard home</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('shows validation errors for empty fields and does not call the API', async () => {
    renderLogin();
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('rejects a malformed email and a short password', async () => {
    renderLogin();
    await userEvent.type(screen.getByLabelText(/email/i), 'not-an-email');
    await userEvent.type(screen.getByLabelText(/password/i), 'short');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('links validation errors to inputs for assistive technology', async () => {
    renderLogin();
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    const email = screen.getByLabelText(/email/i);
    expect(email).toHaveAttribute('aria-invalid', 'true');
    const describedBy = email.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy ?? '')).toHaveTextContent(
      /valid email/i,
    );
  });

  it('logs in, stores the session, and navigates home', async () => {
    vi.mocked(authApi.login).mockResolvedValue({
      accessToken: 'tok',
      user: {
        id: 'u1',
        name: 'Demo User',
        email: 'user@eventhub.local',
        role: 'USER',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    });
    renderLogin();
    await userEvent.type(screen.getByLabelText(/email/i), 'user@eventhub.local');
    await userEvent.type(screen.getByLabelText(/password/i), 'User@12345');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
    expect(sessionStorage.getItem('eventhub.session')).toContain('tok');
  });

  it('shows the API error message on invalid credentials', async () => {
    vi.mocked(authApi.login).mockRejectedValue(
      new ApiError('INVALID_CREDENTIALS', 'Invalid email or password', [], 401),
    );
    renderLogin();
    await userEvent.type(screen.getByLabelText(/email/i), 'user@eventhub.local');
    await userEvent.type(screen.getByLabelText(/password/i), 'Wrong@123');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid email or password',
    );
    expect(sessionStorage.getItem('eventhub.session')).toBeNull();
  });
});
