import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/common/prisma.service';
import {
  ADMIN,
  createTestApp,
  loginAs,
  registerUser,
  resetDatabase,
  seedAdmin,
} from './e2e-helpers';

/**
 * Oversell proof against the real PostgreSQL: many parallel
 * bookings race for the last seats. The conditional atomic
 * UPDATE inside the booking transaction must let exactly the
 * available seats through — never more, never negative.
 */
describe('Booking concurrency (e2e, real PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  }, 60000);

  beforeEach(async () => {
    await resetDatabase(prisma);
    await seedAdmin(prisma);
    adminToken = await loginAs(app, ADMIN.email, ADMIN.password);
  });

  afterAll(async () => {
    await app.close();
  });

  async function createEvent(seatsAvailable: number): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CON-101',
        name: 'Hyderabad Rock Fest',
        venue: 'Hyderabad Arena',
        category: 'concert',
        startsAt: '2027-01-20T18:00:00.000Z',
        ticketPricePaise: 79900,
        seatsAvailable,
      })
      .expect(201);
    return (response.body as { id: string }).id;
  }

  async function makeUsers(count: number): Promise<string[]> {
    const tokens: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const { token } = await registerUser(
        app,
        `racer-${i}@eventhub.local`,
        'User@12345',
        `Racer ${i}`,
      );
      tokens.push(token);
    }
    return tokens;
  }

  function bookRaw(token: string, eventId: string, tickets: number) {
    return request(app.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets });
  }

  it('25 parallel single-ticket bookings for 10 seats: exactly 10 succeed', async () => {
    const eventId = await createEvent(10);
    const tokens = await makeUsers(25);

    const responses = await Promise.all(
      tokens.map((token) => bookRaw(token, eventId, 1)),
    );
    const statuses = responses.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(10);
    expect(statuses.filter((s) => s === 409)).toHaveLength(15);

    const event = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    expect(event.seatsAvailable).toBe(0);

    const confirmed = await prisma.booking.aggregate({
      where: { eventId, status: 'CONFIRMED' },
      _sum: { tickets: true },
      _count: true,
    });
    expect(confirmed._sum.tickets).toBe(10);
    expect(confirmed._count).toBe(10);
  }, 120000);

  it('parallel 3-ticket bursts never oversell and never go negative', async () => {
    const eventId = await createEvent(10);
    const tokens = await makeUsers(10);

    const responses = await Promise.all(
      tokens.map((token) => bookRaw(token, eventId, 3)),
    );
    const statuses = responses.map((r) => r.status);
    // 10 seats / 3 per booking = 3 winners (9 seats), 7 losers.
    expect(statuses.filter((s) => s === 201)).toHaveLength(3);
    expect(statuses.filter((s) => s === 409)).toHaveLength(7);

    const event = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    expect(event.seatsAvailable).toBe(1);
    expect(event.seatsAvailable).toBeGreaterThanOrEqual(0);

    const confirmed = await prisma.booking.aggregate({
      where: { eventId, status: 'CONFIRMED' },
      _sum: { tickets: true },
    });
    expect(confirmed._sum.tickets).toBe(9);
  }, 120000);

  it('parallel double-cancel restores seats exactly once', async () => {
    const eventId = await createEvent(10);
    const [token] = await makeUsers(1);
    const booked = await bookRaw(token, eventId, 4).expect(201);
    const bookingId = (booked.body as { id: string }).id;

    const cancels = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${token}`),
      request(app.getHttpServer())
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${token}`),
    ]);
    const statuses = cancels.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409]);

    const event = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    expect(event.seatsAvailable).toBe(10);
  }, 120000);
});
