import { Test } from '@nestjs/testing';
import { SystemClock } from './common/clock';
import {
  BOOKINGS_REPOSITORY,
  CLOCK,
  EVENTS_REPOSITORY,
  USERS_REPOSITORY,
} from './common/tokens';
import { AppModule } from './app.module';
import { BookingsService } from './bookings/bookings.service';
import { EventsService } from './events/events.service';
import { UsersService } from './users/users.service';
import { FakeStore } from '../test/fakes/fake-store';
import { InMemoryBookingsRepository } from '../test/fakes/in-memory-bookings.repository';
import { InMemoryEventsRepository } from '../test/fakes/in-memory-events.repository';
import { InMemoryUsersRepository } from '../test/fakes/in-memory-users.repository';

describe('AppModule wiring', () => {
  it('resolves domain services with fake repositories bound', async () => {
    const store = new FakeStore();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(EVENTS_REPOSITORY)
      .useValue(new InMemoryEventsRepository(store))
      .overrideProvider(BOOKINGS_REPOSITORY)
      .useValue(new InMemoryBookingsRepository(store))
      .overrideProvider(USERS_REPOSITORY)
      .useValue(new InMemoryUsersRepository(store))
      .compile();

    expect(moduleRef.get(EventsService)).toBeInstanceOf(EventsService);
    expect(moduleRef.get(BookingsService)).toBeInstanceOf(
      BookingsService,
    );
    expect(moduleRef.get(UsersService)).toBeInstanceOf(UsersService);
    expect(moduleRef.get(CLOCK)).toBeInstanceOf(SystemClock);
    await moduleRef.close();
  });

  it('fails loudly when a repository has no implementation bound', async () => {
    // Phase 3 binds Prisma implementations; until then resolving a
    // repository-backed service without an override must fail with
    // a clear message instead of a cryptic DI error.
    await expect(
      Test.createTestingModule({ imports: [AppModule] }).compile(),
    ).rejects.toThrow(/Phase 3/);
  });
});
