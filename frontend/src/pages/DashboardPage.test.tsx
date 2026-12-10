import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, eventsApi } from '../api/client';
import type { EventItem, PagedEvents } from '../api/types';
import { AuthProvider } from '../auth/AuthContext';
import { ToastProvider } from '../components/Toasts';
import DashboardPage from './DashboardPage';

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
    eventsApi: { list: vi.fn(), search: vi.fn(), book: vi.fn() },
    bookingsApi: {},
  };
});

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    eventCode: 'CON-101',
    name: 'Hyderabad Rock Fest',
    venue: 'Hyderabad Arena',
    category: 'concert',
    startsAt: '2027-01-20T18:00:00.000Z',
    ticketPricePaise: 79900,
    seatsAvailable: 40,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

function page(data: EventItem[], total = data.length, pageNo = 1): PagedEvents {
  return { data, total, page: pageNo, limit: 12 };
}

function renderDashboard() {
  return render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>,
  );
}

describe('DashboardPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('renders upcoming events from the list endpoint', async () => {
    vi.mocked(eventsApi.list).mockResolvedValue(
      page([makeEvent(), makeEvent({ id: 'evt-2', name: 'DevCraft Conf', eventCode: 'CNF-202' })]),
    );
    renderDashboard();

    expect(await screen.findByText('Hyderabad Rock Fest')).toBeInTheDocument();
    expect(screen.getByText('DevCraft Conf')).toBeInTheDocument();
    expect(eventsApi.list).toHaveBeenCalledWith(1, 12);
  });

  it('shows a loading state while events load', async () => {
    vi.mocked(eventsApi.list).mockReturnValue(new Promise(() => {}));
    renderDashboard();
    expect(await screen.findByLabelText(/loading events/i)).toBeInTheDocument();
  });

  it('debounces search text and converts rupee prices to paise', async () => {
    vi.mocked(eventsApi.list).mockResolvedValue(page([makeEvent()]));
    vi.mocked(eventsApi.search).mockResolvedValue(page([makeEvent()]));
    renderDashboard();
    await screen.findByText('Hyderabad Rock Fest');

    await userEvent.type(screen.getByLabelText(/search events/i), 'rock');
    await userEvent.type(screen.getByLabelText(/min price/i), '100');

    await waitFor(() =>
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'rock', minPrice: 10000 }),
      ),
    );
  });

  it('searches by category and clears filters back to the plain list', async () => {
    vi.mocked(eventsApi.list).mockResolvedValue(page([makeEvent()]));
    vi.mocked(eventsApi.search).mockResolvedValue(page([]));
    renderDashboard();
    await screen.findByText('Hyderabad Rock Fest');

    await userEvent.selectOptions(screen.getByLabelText(/category/i), 'sports');
    await waitFor(() =>
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'sports' }),
      ),
    );
    expect(await screen.findByText(/no events found/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    await waitFor(() => expect(eventsApi.list).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Hyderabad Rock Fest')).toBeInTheDocument();
  });

  it('paginates with Next and Previous', async () => {
    vi.mocked(eventsApi.list)
      .mockResolvedValueOnce(page([makeEvent()], 30, 1))
      .mockResolvedValueOnce(page([makeEvent({ id: 'evt-9', name: 'Page Two Gig' })], 30, 2));
    renderDashboard();
    await screen.findByText('Hyderabad Rock Fest');

    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /next/i }));

    expect(await screen.findByText('Page Two Gig')).toBeInTheDocument();
    expect(eventsApi.list).toHaveBeenLastCalledWith(2, 12);
    expect(screen.getByText(/page 2 of 3/i)).toBeInTheDocument();
  });

  it('shows an error with retry when loading fails', async () => {
    vi.mocked(eventsApi.list).mockRejectedValue(
      new ApiError('NETWORK_ERROR', 'Could not reach the server', [], 0),
    );
    renderDashboard();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not reach the server',
    );
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('books through the modal, toasts success, and refreshes the list', async () => {
    vi.mocked(eventsApi.list).mockResolvedValue(page([makeEvent()]));
    vi.mocked(eventsApi.book).mockResolvedValue({
      id: 'bk-1',
      userId: 'u1',
      eventId: 'evt-1',
      tickets: 1,
      totalPricePaise: 79900,
      bookedAt: '2026-12-11T00:00:00.000Z',
      status: 'CONFIRMED',
      cancelledAt: null,
      event: {
        id: 'evt-1',
        eventCode: 'CON-101',
        name: 'Hyderabad Rock Fest',
        venue: 'Hyderabad Arena',
        startsAt: '2027-01-20T18:00:00.000Z',
      },
    });
    renderDashboard();
    await screen.findByText('Hyderabad Rock Fest');

    await userEvent.click(screen.getByRole('button', { name: /book tickets/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    await waitFor(() => expect(eventsApi.list).toHaveBeenCalledTimes(2));
  });
});
