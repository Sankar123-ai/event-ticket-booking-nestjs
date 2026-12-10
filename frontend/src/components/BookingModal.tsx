import { useEffect, useRef, useState } from 'react';
import { ApiError, eventsApi } from '../api/client';
import type { Booking, EventItem } from '../api/types';
import { formatDateTimeIST } from '../utils/dates';
import { formatPaise } from '../utils/money';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
}

/**
 * Ticket quantity picker + booking submission.
 *
 * Quantity is kept as raw text so typing is never fought by the
 * component; validity (whole number, 1..seatsAvailable) is
 * derived and shown inline, and the stepper buttons clamp at the
 * bounds. The live total is computed in paise and formatted at
 * the edge. The backend re-validates everything on submit.
 *
 * Keyboard/focus: Escape closes, the quantity input is focused
 * on open, and focus returns to the element that opened the
 * modal (the Book button) on close.
 */
export default function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const [quantityText, setQuantityText] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const previouslyFocused = useRef<Element | null>(null);

  const quantity = Number(quantityText);
  const quantityValid =
    Number.isInteger(quantity) && quantity >= 1 && quantity <= event.seatsAvailable;
  const quantityError = quantityValid
    ? null
    : `Choose between 1 and ${event.seatsAvailable} tickets`;

  useEffect(() => {
    previouslyFocused.current = document.activeElement;
    inputRef.current?.focus();
    inputRef.current?.select();
    return () => {
      if (previouslyFocused.current instanceof HTMLElement) {
        previouslyFocused.current.focus();
      }
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function step(delta: number) {
    const current = Number.isInteger(quantity) ? quantity : 1;
    const next = Math.min(event.seatsAvailable, Math.max(1, current + delta));
    setQuantityText(String(next));
  }

  async function handleConfirm() {
    if (!quantityValid || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const booking = await eventsApi.book(event.id, quantity);
      onBooked(booking);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Booking failed. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="animate-pop-in w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="booking-modal-title"
              className="text-xl font-extrabold text-slate-900"
            >
              Book tickets
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {event.name} · {event.venue}
            </p>
            <p className="text-sm text-slate-500">
              {formatDateTimeIST(event.startsAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:ring-4 focus:ring-indigo-100 focus:outline-none"
          >
            ✕
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {error}
          </p>
        )}

        <div className="mt-6">
          <label
            htmlFor="booking-quantity"
            className="mb-1.5 block text-sm font-semibold text-slate-700"
          >
            Tickets
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease quantity"
              disabled={!quantityValid || quantity <= 1}
              onClick={() => step(-1)}
              className="h-11 w-11 rounded-xl border border-slate-300 text-lg font-bold text-slate-700 transition hover:bg-slate-50 focus:ring-4 focus:ring-indigo-100 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            >
              −
            </button>
            <input
              id="booking-quantity"
              ref={inputRef}
              type="number"
              min={1}
              max={event.seatsAvailable}
              value={quantityText}
              aria-invalid={quantityError ? true : undefined}
              aria-describedby={quantityError ? 'booking-quantity-error' : undefined}
              onChange={(e) => setQuantityText(e.target.value)}
              className="h-11 w-24 rounded-xl border border-slate-300 px-3 text-center text-lg font-bold text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />
            <button
              type="button"
              aria-label="Increase quantity"
              disabled={!quantityValid || quantity >= event.seatsAvailable}
              onClick={() => step(1)}
              className="h-11 w-11 rounded-xl border border-slate-300 text-lg font-bold text-slate-700 transition hover:bg-slate-50 focus:ring-4 focus:ring-indigo-100 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            >
              +
            </button>
            <span className="text-sm text-slate-500">
              of {event.seatsAvailable} available
            </span>
          </div>
          {quantityError && (
            <p
              id="booking-quantity-error"
              className="mt-1.5 text-sm font-medium text-red-600"
            >
              {quantityError}
            </p>
          )}
        </div>

        <dl className="mt-6 space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate-500">Price per ticket</dt>
            <dd className="font-semibold text-slate-900">
              {formatPaise(event.ticketPricePaise)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base">
            <dt className="font-semibold text-slate-700">Total</dt>
            <dd className="font-extrabold text-slate-900">
              {quantityValid
                ? formatPaise(event.ticketPricePaise * quantity)
                : '—'}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-300 px-4 py-3 font-semibold text-slate-700 transition hover:bg-slate-50 focus:ring-4 focus:ring-indigo-100 focus:outline-none"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!quantityValid || submitting}
            onClick={handleConfirm}
            className="flex-1 rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-500 focus:ring-4 focus:ring-indigo-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Booking…' : 'Confirm booking'}
          </button>
        </div>
      </div>
    </div>
  );
}
