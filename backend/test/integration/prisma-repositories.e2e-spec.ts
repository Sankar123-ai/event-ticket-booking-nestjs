import { execSync } from 'node:child_process';
import {
  BookingStatus,
  Event,
  EventCategory,
  Role,
  User,
} from '../../src/common/domain-types';
import {
  EmailAlreadyRegisteredError,
  EventCodeAlreadyExistsError,
} from '../../src/common/domain-exceptions';
import { PrismaService } from '../../src/common/prisma.service';
import { PrismaBookingsRepository } from '../../src/bookings/prisma-bookings.repository';
import { PrismaEventsRepository } from '../../src/events/prisma-events.repository';
import { PrismaUsersRepository } from '../../src/users/prisma-users.repository';

/**
 * Integration tests against the real test PostgreSQL
 * (TEST_DATABASE_URL). Migrations are deployed once, then every
 * test starts from truncated tables.
 */
describe('Prisma repositories (integration, real PostgreSQL)', () => {
  let prisma: PrismaService;
  let events: PrismaEventsRepository;
  let bookings: PrismaBookingsRepository;
  let users: PrismaUsersRepository;

  const NOW = new Date('2026-12-10T12:00:00.000Z');

  function makeEvent(overrides: Partial<Event> = {}): Event {
    return {
      id: '11111111-1111-4111-8111-111111111111',
      eventCode: 'CON-101',
      name: 'Hyderabad Rock Fest',
      venue: 'Hyderabad Arena',
      category: EventCategory.CONCERT,
      startsAt: new Date('2026-12-20T18:00:00.000Z'),
      ticketPricePaise: 79900,
      seatsAvailable: 10,
      createdAt: NOW,
      updatedAt: NOW,
      ...overrides,
    };
  }

  function makeUser(overrides: Partial<User> = {}): User {
    return {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Demo User',
      email: 'user@eventhub.local',
      passwordHash: '$2b$10$fakehashfakehashfakehashfakehashfakehashfakeha',
      role: Role.USER,
      createdAt: NOW,
      ...overrides,
    };
  }

  beforeAll(async () => {
    const testUrl = process.env.TEST_DATABASE_URL;
    if (!testUrl) throw new Error('TEST_DATABASE_URL is not set');
    execSync('npx prisma migrate deploy', {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: testUrl },
      stdio: 'pipe',
    });
    prisma = new PrismaService(testUrl);
    await prisma.onModuleInit();
    events = new PrismaEventsRepository(prisma);
    bookings = new PrismaBookingsRepository(prisma);
    users = new PrismaUsersRepository(prisma);
  }, 120000);

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE',
    );
  });

  afterAll(async () => {
    await prisma.onModuleDestroy();
  });

  describe('PrismaEventsRepository', () => {
    it('creates and reads back an event with lowercase category', async () => {
      const created = await events.create(makeEvent());
      expect(created.category).toBe(EventCategory.CONCERT);
      const found = await events.findById(created.id);
      expect(found?.eventCode).toBe('CON-101');
      expect(found?.startsAt.toISOString()).toBe('2026-12-20T18:00:00.000Z');
      expect((await events.findByCode('CON-101'))?.id).toBe(created.id);
      expect(await events.findById('missing')).toBeNull();
    });

    it('maps a duplicate event code to the domain 409 error', async () => {
      await events.create(makeEvent());
      await expect(
        events.create(
          makeEvent({ id: '33333333-3333-4333-8333-333333333333' }),
        ),
      ).rejects.toThrow(EventCodeAlreadyExistsError);
    });

    it('updates and deletes events', async () => {
      const created = await events.create(makeEvent());
      const updated = await events.update({
        ...created,
        name: 'Renamed Fest',
        updatedAt: new Date('2026-12-11T12:00:00.000Z'),
      });
      expect(updated.name).toBe('Renamed Fest');
      await events.delete(created.id);
      expect(await events.findById(created.id)).toBeNull();
    });

    it('lists upcoming events soonest-first with pagination and filters', async () => {
      await events.create(makeEvent());
      await events.create(
        makeEvent({
          id: '44444444-4444-4444-8444-444444444444',
          eventCode: 'CNF-202',
          name: 'DevCraft Conference',
          venue: 'HICC',
          category: EventCategory.CONFERENCE,
          startsAt: new Date('2026-12-15T09:00:00.000Z'),
          ticketPricePaise: 249900,
        }),
      );
      await events.create(
        makeEvent({
          id: '55555555-5555-4555-8555-555555555555',
          eventCode: 'OLD-001',
          startsAt: new Date('2026-12-01T09:00:00.000Z'),
        }),
      );

      const page1 = await events.listUpcoming(NOW, {}, { page: 1, limit: 1 });
      expect(page1.total).toBe(2);
      expect(page1.data[0].eventCode).toBe('CNF-202');

      const byQ = await events.listUpcoming(
        NOW,
        { q: 'rock' },
        { page: 1, limit: 12 },
      );
      expect(byQ.data.map((e) => e.eventCode)).toEqual(['CON-101']);

      const byCategory = await events.listUpcoming(
        NOW,
        { category: EventCategory.CONFERENCE },
        { page: 1, limit: 12 },
      );
      expect(byCategory.data.map((e) => e.eventCode)).toEqual(['CNF-202']);

      const byPrice = await events.listUpcoming(
        NOW,
        { maxPricePaise: 100000 },
        { page: 1, limit: 12 },
      );
      expect(byPrice.data.map((e) => e.eventCode)).toEqual(['CON-101']);
    });

    it('increments seats atomically and reports confirmed bookings', async () => {
      const created = await events.create(makeEvent());
      expect(await events.hasConfirmedBookings(created.id)).toBe(false);
      const grown = await events.incrementSeats(
        created.id,
        5,
        new Date('2026-12-11T12:00:00.000Z'),
      );
      expect(grown.seatsAvailable).toBe(15);
    });
  });

  describe('PrismaUsersRepository', () => {
    it('creates and finds users by email and id', async () => {
      const created = await users.create(makeUser());
      expect((await users.findByEmail('user@eventhub.local'))?.id).toBe(
        created.id,
      );
      expect((await users.findById(created.id))?.role).toBe(Role.USER);
      expect(await users.findByEmail('nobody@eventhub.local')).toBeNull();
    });

    it('maps a duplicate email to the domain 409 error', async () => {
      await users.create(makeUser());
      await expect(
        users.create(
          makeUser({ id: '66666666-6666-4666-8666-666666666666' }),
        ),
      ).rejects.toThrow(EmailAlreadyRegisteredError);
    });
  });

  describe('PrismaBookingsRepository', () => {
    it('decrements seats and inserts the booking in one operation', async () => {
      const user = await users.create(makeUser());
      const event = await events.create(makeEvent());
      const ok = await bookings.createWithSeatDecrement({
        id: '77777777-7777-4777-8777-777777777777',
        userId: user.id,
        eventId: event.id,
        tickets: 3,
        totalPricePaise: 239700,
        bookedAt: NOW,
        status: BookingStatus.CONFIRMED,
        cancelledAt: null,
      });
      expect(ok).toBe(true);
      expect((await events.findById(event.id))?.seatsAvailable).toBe(7);
      expect(await events.hasConfirmedBookings(event.id)).toBe(true);
    });

    it('refuses oversell without inserting a booking or touching seats', async () => {
      const user = await users.create(makeUser());
      const event = await events.create(makeEvent({ seatsAvailable: 2 }));
      const ok = await bookings.createWithSeatDecrement({
        id: '77777777-7777-4777-8777-777777777777',
        userId: user.id,
        eventId: event.id,
        tickets: 3,
        totalPricePaise: 239700,
        bookedAt: NOW,
        status: BookingStatus.CONFIRMED,
        cancelledAt: null,
      });
      expect(ok).toBe(false);
      expect((await events.findById(event.id))?.seatsAvailable).toBe(2);
      expect(await bookings.findByUserId(user.id)).toEqual([]);
    });

    it('cancels with seat restore and lists bookings newest first', async () => {
      const user = await users.create(makeUser());
      const event = await events.create(makeEvent());
      const base = {
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        totalPricePaise: 159800,
        status: BookingStatus.CONFIRMED,
        cancelledAt: null,
      };
      await bookings.createWithSeatDecrement({
        ...base,
        id: '77777777-7777-4777-8777-777777777777',
        bookedAt: new Date('2026-12-10T12:00:00.000Z'),
      });
      await bookings.createWithSeatDecrement({
        ...base,
        id: '88888888-8888-4888-8888-888888888888',
        bookedAt: new Date('2026-12-10T13:00:00.000Z'),
      });
      const mine = await bookings.findByUserId(user.id);
      expect(mine.map((b) => b.id)).toEqual([
        '88888888-8888-4888-8888-888888888888',
        '77777777-7777-4777-8777-777777777777',
      ]);

      const cancelledAt = new Date('2026-12-10T14:00:00.000Z');
      const cancelled = await bookings.cancelWithSeatRestore(
        mine[1],
        cancelledAt,
      );
      expect(cancelled.status).toBe(BookingStatus.CANCELLED);
      expect(cancelled.cancelledAt?.toISOString()).toBe(
        cancelledAt.toISOString(),
      );
      expect((await events.findById(event.id))?.seatsAvailable).toBe(8);
    });
  });
});
