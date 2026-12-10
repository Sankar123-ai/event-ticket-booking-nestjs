import { useEffect, useRef, useState } from 'react';
import { EVENT_CATEGORIES, type EventCategory } from '../api/types';
import { rupeesToPaise } from '../utils/money';

/** Filters as sent to the API: prices already converted to paise. */
export interface SearchFilters {
  q?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: number;
  maxPrice?: number;
}

interface SearchBarProps {
  onSearch: (filters: SearchFilters) => void;
}

const DEBOUNCE_MS = 300;

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 shadow-sm transition outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100';
const labelClass = 'mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase';

/**
 * Search + filter controls. Text and price typing is debounced
 * (300ms) so the API is not hit per keystroke; rupee prices are
 * converted to paise here, at the UI edge, and invalid price
 * text is simply not sent as a filter. Date inputs map to
 * start/end-of-day UTC instants.
 */
export default function SearchBar({ onSearch }: SearchBarProps) {
  const [q, setQ] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const lastEmitted = useRef<string>('{}');

  function buildFilters(): SearchFilters {
    const filters: SearchFilters = {};
    if (q.trim()) filters.q = q.trim();
    if (venue.trim()) filters.venue = venue.trim();
    if (category) filters.category = category as EventCategory;
    if (dateFrom) filters.dateFrom = `${dateFrom}T00:00:00.000Z`;
    if (dateTo) filters.dateTo = `${dateTo}T23:59:59.999Z`;
    const min = rupeesToPaise(minPrice);
    if (!Number.isNaN(min)) filters.minPrice = min;
    const max = rupeesToPaise(maxPrice);
    if (!Number.isNaN(max)) filters.maxPrice = max;
    return filters;
  }

  useEffect(() => {
    const filters = buildFilters();
    const serialized = JSON.stringify(filters);
    if (serialized === lastEmitted.current) return;
    const timer = window.setTimeout(() => {
      lastEmitted.current = serialized;
      onSearch(filters);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
    // buildFilters reads the field states listed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, venue, category, dateFrom, dateTo, minPrice, maxPrice]);

  function clearFilters() {
    setQ('');
    setVenue('');
    setCategory('');
    setDateFrom('');
    setDateTo('');
    setMinPrice('');
    setMaxPrice('');
    lastEmitted.current = '{}';
    onSearch({});
  }

  const hasFilters =
    q || venue || category || dateFrom || dateTo || minPrice || maxPrice;

  return (
    <section
      aria-label="Search and filter events"
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <label htmlFor="search-q" className={labelClass}>
            Search events
          </label>
          <input
            id="search-q"
            type="search"
            placeholder="Search by name or event code…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="search-venue" className={labelClass}>
            Venue
          </label>
          <input
            id="search-venue"
            type="text"
            placeholder="Any venue"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="search-category" className={labelClass}>
            Category
          </label>
          <select
            id="search-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          >
            <option value="">All categories</option>
            {EVENT_CATEGORIES.map((value) => (
              <option key={value} value={value} className="capitalize">
                {value}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="search-from" className={labelClass}>
            From date
          </label>
          <input
            id="search-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="search-to" className={labelClass}>
            To date
          </label>
          <input
            id="search-to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="search-min-price" className={labelClass}>
            Min price (₹)
          </label>
          <input
            id="search-min-price"
            type="number"
            min={0}
            placeholder="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="search-max-price" className={labelClass}>
            Max price (₹)
          </label>
          <input
            id="search-max-price"
            type="number"
            min={0}
            placeholder="Any"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      {hasFilters && (
        <button
          type="button"
          onClick={clearFilters}
          className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:ring-4 focus:ring-indigo-100 focus:outline-none"
        >
          Clear filters
        </button>
      )}
    </section>
  );
}
