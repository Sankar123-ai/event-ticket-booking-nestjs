import { useState, type FormEvent } from 'react';
import {
  EVENT_CATEGORIES,
  type CreateEventPayload,
  type EventItem,
  type UpdateEventPayload,
} from '../api/types';
import { datetimeLocalToIso, toDatetimeLocalValue } from '../utils/dates';
import { paiseToRupeesInput, rupeesToPaise } from '../utils/money';
import { hasErrors, validateRequired } from '../utils/validation';
import FormField from './FormField';

interface EventFormProps {
  /** Present in edit mode; absent when creating. */
  initial?: EventItem | null;
  serverError?: string | null;
  onSubmit: (payload: CreateEventPayload | UpdateEventPayload) => Promise<void>;
  onCancelEdit?: () => void;
}

interface EventFormErrors {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  startsAt?: string;
  price?: string;
  seatsAvailable?: string;
}

const selectClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 shadow-sm transition outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100';

/**
 * Create/edit event form. Prices are typed in rupees and
 * converted to integer paise on submit; startsAt uses a
 * datetime-local input converted to an ISO UTC instant. In edit
 * mode there is deliberately no seats field: the backend seat
 * policy rejects seatsAvailable on update, so seats change only
 * through the add-seats control and bookings.
 */
export default function EventForm({
  initial,
  serverError,
  onSubmit,
  onCancelEdit,
}: EventFormProps) {
  const editing = Boolean(initial);
  const [eventCode, setEventCode] = useState(initial?.eventCode ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [venue, setVenue] = useState(initial?.venue ?? '');
  const [category, setCategory] = useState<string>(initial?.category ?? '');
  const [startsAt, setStartsAt] = useState(
    initial ? toDatetimeLocalValue(initial.startsAt) : '',
  );
  const [price, setPrice] = useState(
    initial ? paiseToRupeesInput(initial.ticketPricePaise) : '',
  );
  const [seats, setSeats] = useState('');
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const pricePaise = rupeesToPaise(price);
    const seatsNumber = Number(seats);
    const nextErrors: EventFormErrors = {
      eventCode: validateRequired(eventCode, 'Event code'),
      name: validateRequired(name, 'Event name'),
      venue: validateRequired(venue, 'Venue'),
      category: category ? undefined : 'Category is required',
      startsAt:
        startsAt && !Number.isNaN(new Date(startsAt).getTime())
          ? undefined
          : 'Enter a valid start date and time',
      price: Number.isNaN(pricePaise) ? 'Enter a valid price' : undefined,
      seatsAvailable: editing
        ? undefined
        : Number.isInteger(seatsNumber) && seatsNumber >= 0 && seats.trim() !== ''
          ? undefined
          : 'Seats must be a whole number of 0 or more',
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;

    const base: UpdateEventPayload = {
      eventCode: eventCode.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category: category as UpdateEventPayload['category'],
      startsAt: datetimeLocalToIso(startsAt),
      ticketPricePaise: pricePaise,
    };
    setSubmitting(true);
    try {
      await onSubmit(editing ? base : { ...base, seatsAvailable: seatsNumber });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-lg font-extrabold text-slate-900">
        {editing ? `Edit event — ${initial?.name}` : 'Add a new event'}
      </h2>

      {serverError && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {serverError}
        </p>
      )}

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <FormField
          label="Event code"
          name="eventCode"
          placeholder="CON-101"
          value={eventCode}
          error={errors.eventCode}
          onChange={(e) => setEventCode(e.target.value)}
        />
        <FormField
          label="Event name"
          name="name"
          placeholder="Hyderabad Rock Fest"
          value={name}
          error={errors.name}
          onChange={(e) => setName(e.target.value)}
        />
        <FormField
          label="Venue"
          name="venue"
          placeholder="Hyderabad Arena"
          value={venue}
          error={errors.venue}
          onChange={(e) => setVenue(e.target.value)}
        />
        <div>
          <label
            htmlFor="event-category"
            className="mb-1.5 block text-sm font-semibold text-slate-700"
          >
            Category
          </label>
          <select
            id="event-category"
            value={category}
            aria-invalid={errors.category ? true : undefined}
            aria-describedby={errors.category ? 'event-category-error' : undefined}
            onChange={(e) => setCategory(e.target.value)}
            className={selectClass}
          >
            <option value="">Select category</option>
            {EVENT_CATEGORIES.map((value) => (
              <option key={value} value={value} className="capitalize">
                {value}
              </option>
            ))}
          </select>
          {errors.category && (
            <p
              id="event-category-error"
              className="mt-1.5 text-sm font-medium text-red-600"
            >
              {errors.category}
            </p>
          )}
        </div>
        <FormField
          label="Starts at"
          name="startsAt"
          type="datetime-local"
          value={startsAt}
          error={errors.startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
        />
        <FormField
          label="Ticket price (₹)"
          name="ticketPrice"
          type="text"
          inputMode="decimal"
          placeholder="499.99"
          value={price}
          error={errors.price}
          onChange={(e) => setPrice(e.target.value)}
        />
        {!editing && (
          <FormField
            label="Seats available"
            name="seatsAvailable"
            type="number"
            min={0}
            placeholder="120"
            value={seats}
            error={errors.seatsAvailable}
            onChange={(e) => setSeats(e.target.value)}
          />
        )}
      </div>

      {editing && (
        <p className="mt-4 rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
          Seats available: {initial?.seatsAvailable}. Seats change only through
          the Add seats control below (and through bookings) — editing an event
          cannot change its seats.
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-500 focus:ring-4 focus:ring-indigo-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting
            ? 'Saving…'
            : editing
              ? 'Save changes'
              : 'Create event'}
        </button>
        {editing && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-50 focus:ring-4 focus:ring-indigo-100 focus:outline-none"
          >
            Cancel editing
          </button>
        )}
      </div>
    </form>
  );
}
