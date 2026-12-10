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
    expect(moduleRef.get(BookingsService)).toBeInstanceOf(BookingsService);
    expect(moduleRef.get(UsersService)).toBeInstanceOf(UsersService);
    expect(moduleRef.get(CLOCK)).toBeInstanceOf(SystemClock);
    await moduleRef.close();
  });

  it('binds Prisma repositories by default', async () => {
    // Phase 3: the repository tokens resolve to the Prisma
    // implementations. PrismaService is stubbed so this unit test
    // never opens a database connection.
    const { PrismaService } = await import('./common/prisma.service');
    const { PrismaEventsRepository } =
      await import('./events/prisma-events.repository');
    const { PrismaBookingsRepository } =
      await import('./bookings/prisma-bookings.repository');
    const { PrismaUsersRepository } =
      await import('./users/prisma-users.repository');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    expect(moduleRef.get(EVENTS_REPOSITORY)).toBeInstanceOf(
      PrismaEventsRepository,
    );
    expect(moduleRef.get(BOOKINGS_REPOSITORY)).toBeInstanceOf(
      PrismaBookingsRepository,
    );
    expect(moduleRef.get(USERS_REPOSITORY)).toBeInstanceOf(
      PrismaUsersRepository,
    );
    await moduleRef.close();
  });
});
