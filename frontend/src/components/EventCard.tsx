import type { EventCategory, EventItem } from '../api/types';
import { hasStarted, formatDateTimeIST } from '../utils/dates';
import { formatPaise } from '../utils/money';

const CATEGORY_STYLES: Record<EventCategory, string> = {
  concert: 'bg-fuchsia-100 text-fuchsia-800 ring-fuchsia-200',
  conference: 'bg-sky-100 text-sky-800 ring-sky-200',
  sports: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  theatre: 'bg-amber-100 text-amber-800 ring-amber-200',
};

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
  /** Injectable clock for deterministic tests. */
  now?: Date;
}

/**
 * One event in the dashboard grid. The Book button mirrors the
 * backend booking rules (sold out / already started disable it
 * with a visible reason), but the API re-validates on submit —
 * the disabled state is UX, not the security boundary.
 */
export default function EventCard({ event, onBook, now }: EventCardProps) {
  const started = hasStarted(event.startsAt, now);
  const soldOut = event.seatsAvailable === 0;
  const unbookable = started || soldOut;
  const reason = started ? 'Already started' : soldOut ? 'Sold out' : null;

  return (
    <article className="animate-fade-up flex flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-100">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg leading-snug font-bold text-slate-900">
            {event.name}
          </h3>
          <p className="mt-0.5 text-xs font-semibold tracking-wide text-slate-400">
            {event.eventCode}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold capitalize ring-1 ${CATEGORY_STYLES[event.category]}`}
        >
          {event.category}
        </span>
      </div>

      <dl className="mt-4 space-y-1.5 text-sm text-slate-600">
        <div className="flex gap-2">
          <dt aria-hidden="true">📍</dt>
          <dd>{event.venue}</dd>
        </div>
        <div className="flex gap-2">
          <dt aria-hidden="true">🗓️</dt>
          <dd>{formatDateTimeIST(event.startsAt)}</dd>
        </div>
        <div className="flex gap-2">
          <dt aria-hidden="true">💺</dt>
          <dd>
            {soldOut ? (
              <span className="font-semibold text-red-600">No seats left</span>
            ) : (
              `${event.seatsAvailable} seats left`
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex items-end justify-between gap-3">
        <p className="text-xl font-extrabold text-slate-900">
          {formatPaise(event.ticketPricePaise)}
        </p>
        {reason && (
          <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 ring-1 ring-red-200">
            {reason}
          </span>
        )}
      </div>

      <button
        type="button"
        disabled={unbookable}
        onClick={() => onBook(event)}
        className="mt-3 w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-500 focus:ring-4 focus:ring-indigo-200 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
      >
        Book tickets
      </button>
    </article>
  );
}
