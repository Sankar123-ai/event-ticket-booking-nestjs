import { ZodType } from 'zod';
import { ValidationError } from './domain-exceptions';

/**
 * Parses untrusted input with a zod schema, translating failures
 * into the domain ValidationError (one detail string per issue)
 * so services never leak zod types to callers.
 */
export function parseInput<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues.map((issue) => {
      const path = issue.path.join('.') || 'input';
      return `${path}: ${issue.message}`;
    });
    throw new ValidationError(details);
  }
  return result.data;
}
