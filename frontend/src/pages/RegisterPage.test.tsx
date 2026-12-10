import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi } from '../api/client';
import { AuthProvider } from '../auth/AuthContext';
import RegisterPage from './RegisterPage';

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

function renderRegister() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<p>Dashboard home</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

async function fillValidForm() {
  await userEvent.type(screen.getByLabelText(/name/i), 'Demo User');
  await userEvent.type(screen.getByLabelText(/email/i), 'user@eventhub.local');
  await userEvent.type(screen.getByLabelText(/^password$/i), 'User@12345');
  await userEvent.type(screen.getByLabelText(/confirm password/i), 'User@12345');
}

describe('RegisterPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('validates name, email, password length, and confirmation match', async () => {
    renderRegister();
    await userEvent.type(screen.getByLabelText(/email/i), 'bad');
    await userEvent.type(screen.getByLabelText(/^password$/i), 'short');
    await userEvent.type(screen.getByLabelText(/confirm password/i), 'different');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('registers and navigates home on success', async () => {
    vi.mocked(authApi.register).mockResolvedValue({
      accessToken: 'tok',
      user: {
        id: 'u1',
        name: 'Demo User',
        email: 'user@eventhub.local',
        role: 'USER',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    });
    renderRegister();
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
    expect(authApi.register).toHaveBeenCalledWith({
      name: 'Demo User',
      email: 'user@eventhub.local',
      password: 'User@12345',
    });
  });

  it('shows the server message when the email is already registered', async () => {
    vi.mocked(authApi.register).mockRejectedValue(
      new ApiError(
        'EMAIL_ALREADY_REGISTERED',
        'An account with this email already exists',
        [],
        409,
      ),
    );
    renderRegister();
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists',
    );
  });
});
