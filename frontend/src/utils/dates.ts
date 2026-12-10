/**
 * Date display helpers. The API stores and compares instants in
 * UTC; the UI renders them in Asia/Kolkata so Indian users see
 * local wall-clock times. Conversion happens only at display.
 */

const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** "2027-01-20T18:00:00.000Z" -> "Wed, 20 Jan 2027, 11:30 pm" (IST). */
export function formatDateTimeIST(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

/** True when the event start is now or in the past (unbookable). */
export function hasStarted(startsAtIso: string, now: Date = new Date()): boolean {
  return new Date(startsAtIso).getTime() <= now.getTime();
}

/** ISO instant -> value for <input type="datetime-local"> in local time. */
export function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/** datetime-local value (local wall clock) -> ISO UTC instant. */
export function datetimeLocalToIso(value: string): string {
  return new Date(value).toISOString();
}
