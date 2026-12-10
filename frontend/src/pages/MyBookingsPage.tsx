import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, bookingsApi } from '../api/client';
import type { Booking } from '../api/types';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/toast-context';
import { formatDateTimeIST, hasStarted } from '../utils/dates';
import { formatPaise } from '../utils/money';

function isCancellable(booking: Booking): boolean {
  return booking.status === 'CONFIRMED' && !hasStarted(booking.event.startsAt);
}

function StatusBadge({ booking }: { booking: Booking }) {
  if (booking.status === 'CANCELLED') {
    return (
      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-500 ring-1 ring-slate-200">
        Cancelled
      </span>
    );
  }
  if (hasStarted(booking.event.startsAt)) {
    return (
      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
        Event started
      </span>
    );
  }
  return (
    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
      Confirmed
    </span>
  );
}

/**
 * The caller's bookings. Cancel appears only where the backend
 * would accept it (CONFIRMED and event not started); cancelling
 * goes through a confirmation dialog, then the returned booking
 * replaces the row in place and a toast confirms. The API still
 * enforces ownership and timing — hiding the button is UX.
 */
export default function MyBookingsPage() {
  const { pushToast } = useToast();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    bookingsApi
      .listMine()
      .then((data) => {
        if (active) setBookings(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Could not load your bookings. Please try again.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCancel() {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      const updated = await bookingsApi.cancel(cancelTarget.id);
      setBookings((current) =>
        (current ?? []).map((booking) =>
          booking.id === updated.id ? updated : booking,
        ),
      );
      setCancelTarget(null);
      pushToast('success', 'Booking cancelled — seats returned to the event.');
    } catch (err) {
      pushToast(
        'error',
        err instanceof ApiError
          ? err.message
          : 'Cancellation failed. Please try again.',
      );
    } finally {
      setCancelling(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
        My bookings
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Your tickets, totals locked in at booking time, and cancellations.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      )}

      {!error && bookings === null && (
        <div
          role="status"
          aria-label="Loading bookings"
          className="mt-6 space-y-4"
        >
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="animate-pulse rounded-3xl border border-slate-200 bg-white p-5"
            >
              <div className="h-5 w-1/2 rounded bg-slate-200" />
              <div className="mt-3 h-4 w-1/3 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      )}

      {bookings !== null && bookings.length === 0 && (
        <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <p className="text-lg font-bold text-slate-800">No bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">
            When you book tickets, they will appear here.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-500 focus:ring-4 focus:ring-indigo-200 focus:outline-none"
          >
            Browse events
          </Link>
        </div>
      )}

      {bookings !== null && bookings.length > 0 && (
        <ul className="mt-6 space-y-4">
          {bookings.map((booking) => (
            <li
              key={booking.id}
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {booking.event.name}
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {booking.event.venue} · {booking.event.eventCode}
                  </p>
                </div>
                <StatusBadge booking={booking} />
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-xs font-bold tracking-wide text-slate-400 uppercase">
                    Event date
                  </dt>
                  <dd className="mt-0.5 font-medium text-slate-800">
                    {formatDateTimeIST(booking.event.startsAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold tracking-wide text-slate-400 uppercase">
                    Tickets
                  </dt>
                  <dd className="mt-0.5 font-medium text-slate-800">
                    {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold tracking-wide text-slate-400 uppercase">
                    Total paid
                  </dt>
                  <dd className="mt-0.5 font-bold text-slate-900">
                    {formatPaise(booking.totalPricePaise)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold tracking-wide text-slate-400 uppercase">
                    Booked on
                  </dt>
                  <dd className="mt-0.5 font-medium text-slate-800">
                    {formatDateTimeIST(booking.bookedAt)}
                  </dd>
                </div>
              </dl>

              {isCancellable(booking) && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setCancelTarget(booking)}
                    className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 focus:ring-4 focus:ring-red-100 focus:outline-none"
                  >
                    Cancel booking
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {cancelTarget && (
        <ConfirmDialog
          title="Cancel this booking?"
          message={`Your ${cancelTarget.tickets} ticket(s) for ${cancelTarget.event.name} will be cancelled and the seats returned. This cannot be undone.`}
          confirmLabel="Yes, cancel"
          cancelLabel="Keep booking"
          busy={cancelling}
          onConfirm={handleCancel}
          onCancel={() => setCancelTarget(null)}
        />
      )}
    </main>
  );
}
