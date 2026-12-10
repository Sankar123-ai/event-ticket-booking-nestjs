import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, bookingsApi } from '../api/client';
import type { Booking } from '../api/types';
import { AuthProvider } from '../auth/AuthContext';
import { ToastProvider } from '../components/Toasts';
import MyBookingsPage from './MyBookingsPage';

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
    bookingsApi: { listMine: vi.fn(), cancel: vi.fn() },
  };
});

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'bk-1',
    userId: 'u1',
    eventId: 'evt-1',
    tickets: 2,
    totalPricePaise: 159800,
    bookedAt: '2026-12-11T10:00:00.000Z',
    status: 'CONFIRMED',
    cancelledAt: null,
    event: {
      id: 'evt-1',
      eventCode: 'CON-101',
      name: 'Hyderabad Rock Fest',
      venue: 'Hyderabad Arena',
      startsAt: '2027-01-20T18:00:00.000Z',
    },
    ...overrides,
  };
}

function renderPage() {
  return render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter>
          <MyBookingsPage />
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>,
  );
}

describe('MyBookingsPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('lists bookings with event summary, tickets, total and status badge', async () => {
    vi.mocked(bookingsApi.listMine).mockResolvedValue([makeBooking()]);
    renderPage();

    expect(await screen.findByText('Hyderabad Rock Fest')).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(screen.getByText('₹1,598.00')).toBeInTheDocument();
    expect(screen.getByText(/confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/11 Dec, 2026/)).toBeInTheDocument();
  });

  it('shows Cancel only on cancellable bookings', async () => {
    vi.mocked(bookingsApi.listMine).mockResolvedValue([
      makeBooking(),
      makeBooking({
        id: 'bk-2',
        status: 'CANCELLED',
        cancelledAt: '2026-12-11T11:00:00.000Z',
        event: {
          id: 'evt-2',
          eventCode: 'THR-404',
          name: 'A Midsummer Night Play',
          venue: 'Ravindra Bharathi',
          startsAt: '2027-02-01T13:30:00.000Z',
        },
      }),
      makeBooking({
        id: 'bk-3',
        event: {
          id: 'evt-3',
          eventCode: 'SPT-303',
          name: 'City Marathon Expo',
          venue: 'Necklace Road',
          startsAt: '2020-01-01T00:00:00.000Z',
        },
      }),
    ]);
    renderPage();

    await screen.findByText('Hyderabad Rock Fest');
    expect(screen.getAllByRole('button', { name: /cancel booking/i })).toHaveLength(1);
    expect(screen.getByText(/cancelled/i)).toBeInTheDocument();
  });

  it('cancels through the confirmation dialog and updates the status', async () => {
    vi.mocked(bookingsApi.listMine).mockResolvedValue([makeBooking()]);
    vi.mocked(bookingsApi.cancel).mockResolvedValue(
      makeBooking({ status: 'CANCELLED', cancelledAt: '2026-12-11T12:00:00.000Z' }),
    );
    renderPage();
    await screen.findByText('Hyderabad Rock Fest');

    await userEvent.click(screen.getByRole('button', { name: /cancel booking/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /yes, cancel/i }));

    expect(bookingsApi.cancel).toHaveBeenCalledWith('bk-1');
    expect(await screen.findByText(/booking cancelled/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /cancel booking/i }),
      ).not.toBeInTheDocument(),
    );
  });

  it('does not call the API when the dialog is dismissed', async () => {
    vi.mocked(bookingsApi.listMine).mockResolvedValue([makeBooking()]);
    renderPage();
    await screen.findByText('Hyderabad Rock Fest');

    await userEvent.click(screen.getByRole('button', { name: /cancel booking/i }));
    await userEvent.click(screen.getByRole('button', { name: /keep booking/i }));

    expect(bookingsApi.cancel).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows an empty state with a link to browse events', async () => {
    vi.mocked(bookingsApi.listMine).mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('shows an error when loading bookings fails', async () => {
    vi.mocked(bookingsApi.listMine).mockRejectedValue(
      new ApiError('NETWORK_ERROR', 'Could not reach the server', [], 0),
    );
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not reach the server',
    );
  });
});
