import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { seedDatabase } from '../prisma/seed';

/**
 * Seed behaviour against the real test PostgreSQL: env fail-fast,
 * idempotent upserts, demo-data invariants (exactly one past and
 * one sold-out event), and the seats guard — re-seeding must never
 * resurrect seats that real bookings already consumed.
 */
describe('seedDatabase (real test PostgreSQL)', () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.TEST_DATABASE_URL } },
  });
  const env = {
    ADMIN_EMAIL: 'seed-admin@eventhub.local',
    ADMIN_PASSWORD: 'SeedAdmin@123',
    ADMIN_NAME: 'Seed Admin',
    DEMO_USER_EMAIL: 'seed-user@eventhub.local',
    DEMO_USER_PASSWORD: 'SeedUser@123',
  };
  const now = new Date('2026-12-11T10:00:00.000Z');

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE',
    );
  });

  it('fails fast with a clear message when admin env is missing', async () => {
    await expect(seedDatabase(prisma, {}, now)).rejects.toThrow(
      /ADMIN_EMAIL.*ADMIN_PASSWORD|ADMIN_PASSWORD.*ADMIN_EMAIL/,
    );
    await expect(
      seedDatabase(prisma, { ADMIN_EMAIL: 'a@b.local' }, now),
    ).rejects.toThrow(/ADMIN_PASSWORD/);
  });

  it('creates an admin, a demo user and 15 events across all categories', async () => {
    const result = await seedDatabase(prisma, env, now);
    expect(result).toEqual({ users: 2, events: 15 });

    const admin = await prisma.user.findUnique({
      where: { email: env.ADMIN_EMAIL },
    });
    expect(admin?.role).toBe('ADMIN');
    expect(admin?.name).toBe('Seed Admin');
    await expect(
      bcrypt.compare(env.ADMIN_PASSWORD, admin!.passwordHash),
    ).resolves.toBe(true);

    const demo = await prisma.user.findUnique({
      where: { email: env.DEMO_USER_EMAIL },
    });
    expect(demo?.role).toBe('USER');

    const events = await prisma.event.findMany();
    expect(events).toHaveLength(15);
    expect(new Set(events.map((e) => e.category))).toEqual(
      new Set(['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE']),
    );
    // Demo-data invariants relative to the seed clock.
    expect(events.filter((e) => e.startsAt <= now)).toHaveLength(1);
    expect(events.filter((e) => e.seatsAvailable === 0)).toHaveLength(1);
    expect(events.filter((e) => e.seatsAvailable === 2)).toHaveLength(1);
    expect(events.every((e) => e.ticketPricePaise > 0)).toBe(true);
  });

  it('is idempotent: a second run creates no duplicates', async () => {
    await seedDatabase(prisma, env, now);
    const first = await prisma.event.findMany({
      orderBy: { eventCode: 'asc' },
    });
    await seedDatabase(prisma, env, now);
    const second = await prisma.event.findMany({
      orderBy: { eventCode: 'asc' },
    });
    expect(second).toHaveLength(first.length);
    expect(second.map((e) => e.id)).toEqual(first.map((e) => e.id));
    await expect(prisma.user.count()).resolves.toBe(2);
  });

  it('refreshes descriptive fields but never resets seats once bookings exist', async () => {
    await seedDatabase(prisma, env, now);
    const event = await prisma.event.findFirstOrThrow({
      where: { eventCode: 'CON-101' },
    });
    const demo = await prisma.user.findUniqueOrThrow({
      where: { email: env.DEMO_USER_EMAIL },
    });
    // Simulate real sales: 3 tickets booked, venue edited by hand.
    await prisma.booking.create({
      data: {
        id: randomUUID(),
        userId: demo.id,
        eventId: event.id,
        tickets: 3,
        totalPricePaise: event.ticketPricePaise * 3,
        bookedAt: now,
        status: 'CONFIRMED',
      },
    });
    await prisma.event.update({
      where: { id: event.id },
      data: { seatsAvailable: event.seatsAvailable - 3, venue: 'Stale Venue' },
    });

    await seedDatabase(prisma, env, now);

    const after = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(after.seatsAvailable).toBe(event.seatsAvailable - 3);
    expect(after.venue).toBe(event.venue);
  });
});
