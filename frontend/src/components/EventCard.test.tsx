import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../api/types';
import EventCard from './EventCard';

const baseEvent: EventItem = {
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

const NOW = new Date('2026-12-11T00:00:00.000Z');

describe('EventCard', () => {
  it('renders event details with the price formatted from paise', () => {
    render(<EventCard event={baseEvent} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByText('Hyderabad Rock Fest')).toBeInTheDocument();
    expect(screen.getByText(/Hyderabad Arena/)).toBeInTheDocument();
    expect(screen.getByText(/concert/i)).toBeInTheDocument();
    expect(screen.getByText('₹799.00')).toBeInTheDocument();
    expect(screen.getByText(/40 seats left/i)).toBeInTheDocument();
    // 18:00 UTC displays as 11:30 pm IST.
    expect(screen.getByText(/20 Jan, 2027/)).toBeInTheDocument();
    expect(screen.getByText(/11:30/)).toBeInTheDocument();
  });

  it('calls onBook with the event when Book is clicked', async () => {
    const onBook = vi.fn();
    render(<EventCard event={baseEvent} now={NOW} onBook={onBook} />);

    const button = screen.getByRole('button', { name: /book tickets/i });
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(onBook).toHaveBeenCalledWith(baseEvent);
  });

  it('disables Book with a visible Sold out reason when no seats remain', () => {
    render(
      <EventCard
        event={{ ...baseEvent, seatsAvailable: 0 }}
        now={NOW}
        onBook={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /book tickets/i })).toBeDisabled();
    expect(screen.getByText(/sold out/i)).toBeInTheDocument();
  });

  it('disables Book with a visible Already started reason for past events', () => {
    render(
      <EventCard
        event={{ ...baseEvent, startsAt: '2026-12-10T18:00:00.000Z' }}
        now={NOW}
        onBook={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /book tickets/i })).toBeDisabled();
    expect(screen.getByText(/already started/i)).toBeInTheDocument();
  });

  it('treats an event starting exactly now as already started', () => {
    render(
      <EventCard
        event={{ ...baseEvent, startsAt: NOW.toISOString() }}
        now={NOW}
        onBook={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /book tickets/i })).toBeDisabled();
    expect(screen.getByText(/already started/i)).toBeInTheDocument();
  });
});
