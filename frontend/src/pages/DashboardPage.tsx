import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ApiError, eventsApi } from '../api/client';
import type { EventItem, PagedEvents } from '../api/types';
import BookingModal from '../components/BookingModal';
import EventCard from '../components/EventCard';
import Pagination from '../components/Pagination';
import SearchBar, { type SearchFilters } from '../components/SearchBar';
import { useToast } from '../components/toast-context';

const PAGE_LIMIT = 12;

function EventSkeletons() {
  return (
    <div
      role="status"
      aria-label="Loading events"
      className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="animate-pulse rounded-3xl border border-slate-200 bg-white p-5"
        >
          <div className="h-5 w-2/3 rounded bg-slate-200" />
          <div className="mt-3 h-4 w-1/2 rounded bg-slate-200" />
          <div className="mt-6 h-4 w-3/4 rounded bg-slate-200" />
          <div className="mt-2 h-4 w-1/3 rounded bg-slate-200" />
          <div className="mt-6 h-10 rounded-xl bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

/**
 * Upcoming-events dashboard. With no filters it pages the plain
 * list endpoint; with filters it uses the search endpoint (the
 * SearchBar debounces and converts prices to paise). Booking
 * goes through BookingModal; success toasts and refreshes the
 * current page so seat counts update immediately.
 */
export default function DashboardPage() {
  const { pushToast } = useToast();
  const location = useLocation();
  const [filters, setFilters] = useState<SearchFilters>({});
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PagedEvents | null>(null);
  const [completedKey, setCompletedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const noticeShown = useRef(false);

  // AdminRoute redirects non-admins here with a notice to surface.
  useEffect(() => {
    const notice = (location.state as { notice?: string } | null)?.notice;
    if (notice && !noticeShown.current) {
      noticeShown.current = true;
      pushToast('info', notice);
    }
  }, [location.state, pushToast]);

  // Loading is derived: the current request key differs from the
  // last completed one. State updates happen only in promise
  // callbacks, never synchronously in the effect body.
  const requestKey = JSON.stringify({ filters, page, refreshKey });
  const loading = completedKey !== requestKey;

  useEffect(() => {
    let active = true;
    const hasFilters = Object.keys(filters).length > 0;
    const request = hasFilters
      ? eventsApi.search({ ...filters, page, limit: PAGE_LIMIT })
      : eventsApi.list(page, PAGE_LIMIT);
    request
      .then((data) => {
        if (!active) return;
        setResult(data);
        setError(null);
        setCompletedKey(requestKey);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Could not load events. Please try again.',
        );
        setCompletedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [filters, page, refreshKey, requestKey]);

  function handleSearch(nextFilters: SearchFilters) {
    setFilters(nextFilters);
    setPage(1);
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <section className="rounded-3xl bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-600 px-6 py-10 text-center shadow-lg shadow-indigo-200">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Find your next event
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-indigo-100 sm:text-base">
          Concerts, conferences, sports, and theatre — book in seconds, with
          prices locked in at booking time.
        </p>
      </section>

      <div className="mt-6">
        <SearchBar onSearch={handleSearch} />
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4"
        >
          <p className="text-sm font-medium text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500 focus:ring-4 focus:ring-red-200 focus:outline-none"
          >
            Retry
          </button>
        </div>
      )}

      {loading && <EventSkeletons />}

      {!loading && !error && result && (
        <>
          <p className="mt-6 text-sm font-medium text-slate-500" aria-live="polite">
            {result.total} {result.total === 1 ? 'event' : 'events'} found
          </p>
          {result.data.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <p className="text-lg font-bold text-slate-800">No events found</p>
              <p className="mt-1 text-sm text-slate-500">
                Try a different search, or clear the filters to see everything
                coming up.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {result.data.map((event) => (
                <EventCard key={event.id} event={event} onBook={setBookingEvent} />
              ))}
            </div>
          )}
          <Pagination
            page={result.page}
            total={result.total}
            limit={result.limit}
            onPageChange={setPage}
          />
        </>
      )}

      {bookingEvent && (
        <BookingModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onBooked={() => {
            pushToast('success', 'Booking confirmed — see My Bookings.');
            setRefreshKey((key) => key + 1);
          }}
        />
      )}
    </main>
  );
}
