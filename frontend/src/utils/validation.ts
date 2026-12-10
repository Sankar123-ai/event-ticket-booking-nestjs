/**
 * Client-side form validation mirroring the backend zod schemas.
 * The API re-validates everything; these checks exist so users
 * get immediate, field-level feedback instead of a round trip.
 */

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | undefined {
  return EMAIL_PATTERN.test(email.trim())
    ? undefined
    : 'Enter a valid email address';
}

export function validatePassword(password: string): string | undefined {
  return password.length >= 8
    ? undefined
    : 'Password must be at least 8 characters';
}

export function validateRequired(
  value: string,
  label: string,
): string | undefined {
  return value.trim() === '' ? `${label} is required` : undefined;
}

export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean);
}
