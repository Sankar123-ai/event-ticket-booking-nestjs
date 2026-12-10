import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';

/**
 * ID source abstraction so tests can use deterministic IDs.
 * Services assign IDs (not repositories) so the same code path
 * works against fakes and Prisma alike.
 */
export interface IdGenerator {
  next(): string;
}

@Injectable()
export class RandomUuidGenerator implements IdGenerator {
  next(): string {
    return randomUUID();
  }
}
