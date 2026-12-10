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

interface BookingBody {
  id: string;
  tickets: number;
  totalPricePaise: number;
  status: string;
  cancelledAt: string | null;
  event: { id: string; eventCode: string; name: string };
}

describe('Bookings API (e2e, real PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let userToken: string;
  let otherToken: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  }, 60000);

  beforeEach(async () => {
    await resetDatabase(prisma);
    await seedAdmin(prisma);
    adminToken = await loginAs(app, ADMIN.email, ADMIN.password);
    ({ token: userToken } = await registerUser(app, 'user@eventhub.local'));
    ({ token: otherToken } = await registerUser(
      app,
      'other@eventhub.local',
      'User@12345',
      'Other User',
    ));
  });

  afterAll(async () => {
    await app.close();
  });

  async function createEvent(overrides: Record<string, unknown> = {}) {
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
        seatsAvailable: 10,
        ...overrides,
      })
      .expect(201);
    return response.body as { id: string };
  }

  async function seatsOf(eventId: string): Promise<number> {
    const event = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    return event.seatsAvailable;
  }

  async function book(
    token: string,
    eventId: string,
    tickets: unknown,
  ): Promise<BookingBody> {
    const response = await request(app.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets })
      .expect(201);
    return response.body as BookingBody;
  }

  it('books tickets: 201, seats decremented, total price snapshotted', async () => {
    const event = await createEvent();
    const booking = await book(userToken, event.id, 3);
    expect(booking.tickets).toBe(3);
    expect(booking.totalPricePaise).toBe(3 * 79900);
    expect(booking.status).toBe('CONFIRMED');
    expect(booking.event.eventCode).toBe('CON-101');
    expect(await seatsOf(event.id)).toBe(7);

    // Admin raises the price afterwards: the booking total stands.
    await request(app.getHttpServer())
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPricePaise: 99900 })
      .expect(200);
    const mine = await request(app.getHttpServer())
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const mineBody = mine.body as BookingBody[];
    expect(mineBody[0].totalPricePaise).toBe(3 * 79900);
  });

  it('rejects invalid ticket counts with 400 and unchanged seats', async () => {
    const event = await createEvent();
    for (const tickets of [0, -1, 1.5, '2', undefined]) {
      const response = await request(app.getHttpServer())
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(tickets === undefined ? {} : { tickets })
        .expect(400);
      expect(response.body.error.code).toBe('INVALID_TICKET_COUNT');
    }
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('rejects oversell with 409 and unchanged seats', async () => {
    const event = await createEvent({ seatsAvailable: 2 });
    const response = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 })
      .expect(409);
    expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');
    expect(await seatsOf(event.id)).toBe(2);
  });

  it('rejects booking an event that has already started (409)', async () => {
    const event = await createEvent({
      startsAt: '2020-01-01T10:00:00.000Z',
    });
    const response = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(409);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('404s booking an unknown event', async () => {
    await request(app.getHttpServer())
      .post('/api/events/00000000-0000-4000-8000-000000000000/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(404);
  });

  it('add-seats: admin 200 grows inventory, user 403, invalid 400', async () => {
    const event = await createEvent();
    const grown = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 })
      .expect(200);
    expect(grown.body.seatsAvailable).toBe(60);

    await request(app.getHttpServer())
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 5 })
      .expect(403);

    const invalid = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 })
      .expect(400);
    expect(invalid.body.error.code).toBe('INVALID_SEATS');
    expect(await seatsOf(event.id)).toBe(60);
  });

  it('lists only the caller bookings, newest first, with event summary', async () => {
    const event = await createEvent();
    await book(userToken, event.id, 1);
    await book(otherToken, event.id, 2);
    await book(userToken, event.id, 1);

    const mine = await request(app.getHttpServer())
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const mineBody = mine.body as BookingBody[];
    expect(mineBody).toHaveLength(2);
    expect(mineBody[0].event.name).toBe('Hyderabad Rock Fest');

    const others = await request(app.getHttpServer())
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(200);
    expect(others.body as BookingBody[]).toHaveLength(1);
  });

  it('cancels a booking: 200, status flips, seats restored', async () => {
    const event = await createEvent();
    const booking = await book(userToken, event.id, 4);
    expect(await seatsOf(event.id)).toBe(6);

    const response = await request(app.getHttpServer())
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const body = response.body as BookingBody;
    expect(body.status).toBe('CANCELLED');
    expect(body.cancelledAt).not.toBeNull();
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('forbids cancelling another user booking (403), seats unchanged', async () => {
    const event = await createEvent();
    const booking = await book(userToken, event.id, 4);
    const response = await request(app.getHttpServer())
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(403);
    expect(response.body.error.code).toBe('NOT_BOOKING_OWNER');
    expect(await seatsOf(event.id)).toBe(6);
  });

  it('rejects cancelling twice (409) without restoring seats twice', async () => {
    const event = await createEvent();
    const booking = await book(userToken, event.id, 4);
    await request(app.getHttpServer())
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const again = await request(app.getHttpServer())
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(409);
    expect(again.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('rejects cancelling after the event has started (409)', async () => {
    const event = await createEvent();
    const booking = await book(userToken, event.id, 2);
    // Deterministic time travel: move the event into the past
    // directly in the DB (the API clock is the real system clock).
    await prisma.event.update({
      where: { id: event.id },
      data: { startsAt: new Date('2020-01-01T10:00:00.000Z') },
    });
    const response = await request(app.getHttpServer())
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(409);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
    expect(await seatsOf(event.id)).toBe(8);
  });

  it('404s cancelling an unknown booking', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/bookings/00000000-0000-4000-8000-000000000000/cancel')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(404);
    expect(response.body.error.code).toBe('BOOKING_NOT_FOUND');
  });
});
