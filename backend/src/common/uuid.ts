const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * True when the value is a well-formed UUID. Repositories check
 * this before querying UUID columns: Postgres rejects malformed
 * UUIDs with a driver error, but "not a UUID" simply means
 * "not found" to the domain.
 */
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
