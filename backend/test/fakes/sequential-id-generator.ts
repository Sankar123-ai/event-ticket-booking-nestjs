import { IdGenerator } from '../../src/common/id-generator';

/** Deterministic IDs (id-1, id-2, ...) so specs can assert exact values. */
export class SequentialIdGenerator implements IdGenerator {
  private counter = 0;

  next(): string {
    this.counter += 1;
    return `id-${this.counter}`;
  }
}
