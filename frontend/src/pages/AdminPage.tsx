import { useCallback, useEffect, useState } from 'react';
import { ApiError, eventsApi } from '../api/client';
import type {
  CreateEventPayload,
  EventItem,
  UpdateEventPayload,
} from '../api/types';
import ConfirmDialog from '../components/ConfirmDialog';
import EventForm from '../components/EventForm';
import { useToast } from '../components/toast-context';
import { formatDateTimeIST } from '../utils/dates';
import { formatPaise } from '../utils/money';

const ADMIN_LIST_LIMIT = 50;

/**
 * Admin event management: create/edit via EventForm, delete
 * behind a confirmation dialog, and add-seats through its
 * dedicated endpoint. The list uses the paginated endpoint at
 * its maximum page size (50) — enough for kata-scale catalogues;
 * a production admin would page or search instead.
 */
export default function AdminPage() {
  const { pushToast } = useToast();
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const result = await eventsApi.list(1, ADMIN_LIST_LIMIT);
      setEvents(result.data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load events. Please try again.',
      );
    }
  }, []);

  // Initial load via promise callbacks (state updates stay out
  // of the effect body); load() remains for post-mutation refresh.
  useEffect(() => {
    let active = true;
    eventsApi
      .list(1, ADMIN_LIST_LIMIT)
      .then((result) => {
        if (!active) return;
        setEvents(result.data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Could not load events. Please try again.',
        );
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleFormSubmit(
    payload: CreateEventPayload | UpdateEventPayload,
  ) {
    setFormError(null);
    try {
      if (editing) {
        await eventsApi.update(editing.id, payload as UpdateEventPayload);
        pushToast('success', 'Event updated.');
        setEditing(null);
      } else {
        await eventsApi.create(payload as CreateEventPayload);
        pushToast('success', 'Event created.');
        setFormKey((key) => key + 1);
      }
      await load();
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Saving failed. Please try again.',
      );
    }
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await eventsApi.remove(deleteTarget.id);
      pushToast('success', `Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
      if (editing?.id === deleteTarget.id) setEditing(null);
      await load();
    } catch (err) {
      pushToast(
        'error',
        err instanceof ApiError
          ? err.message
          : 'Delete failed. Please try again.',
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleAddSeats(event: EventItem) {
    const seats = Number(seatInputs[event.id]);
    if (!Number.isInteger(seats) || seats < 1) {
      pushToast('error', 'Enter a positive whole number of seats to add.');
      return;
    }
    try {
      const updated = await eventsApi.addSeats(event.id, seats);
      setEvents((current) =>
        (current ?? []).map((item) => (item.id === updated.id ? updated : item)),
      );
      setSeatInputs((current) => ({ ...current, [event.id]: '' }));
      pushToast('success', `Added ${seats} seats to ${event.name}.`);
    } catch (err) {
      pushToast(
        'error',
        err instanceof ApiError
          ? err.message
          : 'Adding seats failed. Please try again.',
      );
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
        Admin panel
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Create and manage events. Showing up to {ADMIN_LIST_LIMIT} upcoming
        events.
      </p>

      <div className="mt-6">
        <EventForm
          key={editing ? `edit-${editing.id}` : `create-${formKey}`}
          initial={editing}
          serverError={formError}
          onSubmit={handleFormSubmit}
          onCancelEdit={() => {
            setEditing(null);
            setFormError(null);
          }}
        />
      </div>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      )}

      {events === null && !error && (
        <div role="status" aria-label="Loading events" className="mt-6 space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-20 animate-pulse rounded-3xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      )}

      {events !== null && events.length === 0 && (
        <p className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
          No upcoming events yet — create the first one above.
        </p>
      )}

      {events !== null && events.length > 0 && (
        <ul className="mt-6 space-y-3">
          {events.map((event) => (
            <li
              key={event.id}
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-slate-900">{event.name}</h2>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {event.eventCode} · {event.venue} ·{' '}
                    <span className="capitalize">{event.category}</span>
                  </p>
                  <p className="text-sm text-slate-500">
                    {formatDateTimeIST(event.startsAt)} ·{' '}
                    {formatPaise(event.ticketPricePaise)} ·{' '}
                    {event.seatsAvailable} seats
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(event);
                      setFormError(null);
                    }}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:ring-4 focus:ring-indigo-100 focus:outline-none"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(event)}
                    className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 focus:ring-4 focus:ring-red-100 focus:outline-none"
                  >
                    Delete
                  </button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-end gap-2">
                <div>
                  <label
                    htmlFor={`add-seats-${event.id}`}
                    className="mb-1 block text-xs font-bold tracking-wide text-slate-500 uppercase"
                  >
                    Seats to add for {event.name}
                  </label>
                  <input
                    id={`add-seats-${event.id}`}
                    type="number"
                    min={1}
                    placeholder="25"
                    value={seatInputs[event.id] ?? ''}
                    onChange={(e) =>
                      setSeatInputs((current) => ({
                        ...current,
                        [event.id]: e.target.value,
                      }))
                    }
                    className="w-28 rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleAddSeats(event)}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 focus:ring-4 focus:ring-slate-300 focus:outline-none"
                >
                  Add seats
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={`Delete ${deleteTarget.name}?`}
          message="The event will be removed permanently. Events with any bookings — confirmed or cancelled — cannot be deleted, so booking history is preserved."
          confirmLabel="Yes, delete"
          cancelLabel="Keep event"
          busy={deleting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </main>
  );
}
