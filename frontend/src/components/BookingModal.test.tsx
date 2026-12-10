import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, eventsApi } from '../api/client';
import type { EventItem } from '../api/types';
import BookingModal from './BookingModal';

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
    eventsApi: { book: vi.fn() },
    bookingsApi: {},
  };
});

const event: EventItem = {
  id: 'evt-1',
  eventCode: 'CON-101',
  name: 'Hyderabad Rock Fest',
  venue: 'Hyderabad Arena',
  category: 'concert',
  startsAt: '2027-01-20T18:00:00.000Z',
  ticketPricePaise: 79900,
  seatsAvailable: 3,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

function renderModal() {
  const onClose = vi.fn();
  const onBooked = vi.fn();
  render(<BookingModal event={event} onClose={onClose} onBooked={onBooked} />);
  return { onClose, onBooked };
}

describe('BookingModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the event and a live total that follows the quantity', async () => {
    renderModal();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Hyderabad Rock Fest/)).toBeInTheDocument();
    expect(screen.getAllByText('₹799.00')[0]).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /increase/i }));
    expect(screen.getByLabelText(/^tickets$/i)).toHaveValue(2);
    expect(screen.getByText('₹1,598.00')).toBeInTheDocument();
  });

  it('cannot decrease below 1 or increase above seats available', async () => {
    renderModal();
    expect(screen.getByRole('button', { name: /decrease/i })).toBeDisabled();

    const increase = screen.getByRole('button', { name: /increase/i });
    await userEvent.click(increase);
    await userEvent.click(increase);
    expect(screen.getByLabelText(/^tickets$/i)).toHaveValue(3);
    expect(increase).toBeDisabled();
  });

  it('rejects a typed quantity above seats available', async () => {
    renderModal();
    const input = screen.getByLabelText(/^tickets$/i);
    await userEvent.clear(input);
    await userEvent.type(input, '9');

    expect(await screen.findByText(/between 1 and 3/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm booking/i })).toBeDisabled();
    expect(eventsApi.book).not.toHaveBeenCalled();
  });

  it('books through the API and closes on success', async () => {
    vi.mocked(eventsApi.book).mockResolvedValue({
      id: 'bk-1',
      userId: 'u1',
      eventId: 'evt-1',
      tickets: 2,
      totalPricePaise: 159800,
      bookedAt: '2026-12-11T00:00:00.000Z',
      status: 'CONFIRMED',
      cancelledAt: null,
      event: {
        id: 'evt-1',
        eventCode: 'CON-101',
        name: 'Hyderabad Rock Fest',
        venue: 'Hyderabad Arena',
        startsAt: event.startsAt,
      },
    });
    const { onClose, onBooked } = renderModal();

    await userEvent.click(screen.getByRole('button', { name: /increase/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(eventsApi.book).toHaveBeenCalledWith('evt-1', 2);
    expect(onBooked).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the API error inline and stays open on failure', async () => {
    vi.mocked(eventsApi.book).mockRejectedValue(
      new ApiError(
        'INSUFFICIENT_SEATS',
        'Only 3 seats are available for this event',
        [],
        409,
      ),
    );
    const { onClose } = renderModal();

    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only 3 seats are available for this event',
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on Escape', async () => {
    const { onClose } = renderModal();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
