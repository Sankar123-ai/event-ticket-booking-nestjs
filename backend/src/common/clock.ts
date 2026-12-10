import { Injectable } from '@nestjs/common';

/**
 * Time source abstraction. Services depend on Clock instead of
 * calling `new Date()` directly so "past event" behaviour is
 * deterministic in tests (≈ injecting java.time.Clock in Spring).
 */
export interface Clock {
  now(): Date;
}

// @Injectable ≈ Spring @Component: marks the class for DI.
@Injectable()
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

/** Deterministic clock for tests. */
export class FakeClock implements Clock {
  private current: Date;

  constructor(initial: Date) {
    this.current = new Date(initial.getTime());
  }

  now(): Date {
    // Return a copy: callers must not be able to mutate our time.
    return new Date(this.current.getTime());
  }

  set(next: Date): void {
    this.current = new Date(next.getTime());
  }
}
