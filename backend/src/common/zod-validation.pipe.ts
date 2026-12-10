import { Injectable, PipeTransform } from '@nestjs/common';
import { ZodType } from 'zod';
import { parseInput } from './validation';

/**
 * Validates a request body/query against a zod schema
 * (≈ @Valid + a Spring Validator, but schema-first). Failures
 * become the domain ValidationError, which the global filter
 * renders as 400 VALIDATION_ERROR with per-field details.
 */
@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    return parseInput(this.schema, value ?? {});
  }
}
