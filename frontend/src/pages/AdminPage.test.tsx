import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, eventsApi } from '../api/client';
import type { EventItem, PagedEvents } from '../api/types';
import { AuthProvider } from '../auth/AuthContext';
import { ToastProvider } from '../components/Toasts';
import AdminPage from './AdminPage';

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
    eventsApi: {
      list: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
      addSeats: vi.fn(),
    },
    bookingsApi: {},
  };
});

const existing: EventItem = {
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
};

function page(data: EventItem[]): PagedEvents {
  return { data, total: data.length, page: 1, limit: 50 };
}

function renderAdmin() {
  return render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter>
          <AdminPage />
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>,
  );
}

async function fillCreateForm() {
  await userEvent.type(screen.getByLabelText(/event code/i), 'CNF-202');
  await userEvent.type(screen.getByLabelText(/event name/i), 'DevCraft Conf');
  await userEvent.type(screen.getByLabelText(/^venue$/i), 'HICC');
  await userEvent.selectOptions(screen.getByLabelText(/category/i), 'conference');
  await userEvent.type(screen.getByLabelText(/starts at/i), '2027-01-20T18:00');
  await userEvent.type(screen.getByLabelText(/ticket price/i), '499.99');
  await userEvent.type(screen.getByLabelText(/seats available/i), '120');
}

describe('AdminPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    vi.mocked(eventsApi.list).mockResolvedValue(page([existing]));
  });

  it('lists existing events for management', async () => {
    renderAdmin();
    expect(await screen.findByText('Hyderabad Rock Fest')).toBeInTheDocument();
    expect(eventsApi.list).toHaveBeenCalledWith(1, 50);
  });

  it('validates the create form before calling the API', async () => {
    renderAdmin();
    await screen.findByText('Hyderabad Rock Fest');

    await userEvent.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByText(/event code is required/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid price/i)).toBeInTheDocument();
    expect(eventsApi.create).not.toHaveBeenCalled();
  });

  it('creates an event with the price converted to paise', async () => {
    vi.mocked(eventsApi.create).mockResolvedValue({
      ...existing,
      id: 'evt-2',
      eventCode: 'CNF-202',
    });
    renderAdmin();
    await screen.findByText('Hyderabad Rock Fest');
    await fillCreateForm();

    await userEvent.click(screen.getByRole('button', { name: /create event/i }));

    expect(eventsApi.create).toHaveBeenCalledWith({
      eventCode: 'CNF-202',
      name: 'DevCraft Conf',
      venue: 'HICC',
      category: 'conference',
      startsAt: new Date('2027-01-20T18:00').toISOString(),
      ticketPricePaise: 49999,
      seatsAvailable: 120,
    });
    expect(await screen.findByText(/event created/i)).toBeInTheDocument();
  });

  it('shows the duplicate-code server error in the form', async () => {
    vi.mocked(eventsApi.create).mockRejectedValue(
      new ApiError(
        'EVENT_CODE_ALREADY_EXISTS',
        'An event with code "CON-101" already exists',
        [],
        409,
      ),
    );
    renderAdmin();
    await screen.findByText('Hyderabad Rock Fest');
    await fillCreateForm();

    await userEvent.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An event with code "CON-101" already exists',
    );
  });

  it('edit mode hides the seats field and updates without seatsAvailable', async () => {
    vi.mocked(eventsApi.update).mockResolvedValue({
      ...existing,
      name: 'Hyderabad Rock Fest II',
    });
    renderAdmin();
    await screen.findByText('Hyderabad Rock Fest');

    await userEvent.click(screen.getByRole('button', { name: /edit/i }));

    expect(screen.queryByLabelText(/seats available/i)).not.toBeInTheDocument();
    expect(screen.getByText(/seats change only through/i)).toBeInTheDocument();
    const nameInput = screen.getByLabelText(/event name/i);
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Hyderabad Rock Fest II');
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(eventsApi.update).toHaveBeenCalledTimes(1));
    const [id, payload] = vi.mocked(eventsApi.update).mock.calls[0];
    expect(id).toBe('evt-1');
    expect(payload).not.toHaveProperty('seatsAvailable');
    expect(payload.name).toBe('Hyderabad Rock Fest II');
    expect(payload.ticketPricePaise).toBe(79900);
  });

  it('adds seats through the dedicated endpoint', async () => {
    vi.mocked(eventsApi.addSeats).mockResolvedValue({
      ...existing,
      seatsAvailable: 65,
    });
    renderAdmin();
    await screen.findByText('Hyderabad Rock Fest');

    await userEvent.type(
      screen.getByLabelText(/seats to add for hyderabad rock fest/i),
      '25',
    );
    await userEvent.click(screen.getByRole('button', { name: /add seats/i }));

    expect(eventsApi.addSeats).toHaveBeenCalledWith('evt-1', 25);
    expect(await screen.findByText(/65 seats/i)).toBeInTheDocument();
  });

  it('deletes an event only after confirmation', async () => {
    vi.mocked(eventsApi.remove).mockResolvedValue(undefined);
    vi.mocked(eventsApi.list)
      .mockResolvedValueOnce(page([existing]))
      .mockResolvedValue(page([]));
    renderAdmin();
    await screen.findByText('Hyderabad Rock Fest');

    await userEvent.click(screen.getByRole('button', { name: /delete/i }));
    expect(eventsApi.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /yes, delete/i }));

    expect(eventsApi.remove).toHaveBeenCalledWith('evt-1');
    await waitFor(() =>
      expect(screen.queryByText('Hyderabad Rock Fest')).not.toBeInTheDocument(),
    );
  });
});
