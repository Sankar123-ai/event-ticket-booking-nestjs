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

const FUTURE = '2027-01-20T18:00:00.000Z';

function eventPayload(overrides: Record<string, unknown> = {}) {
  return {
    eventCode: 'CON-101',
    name: 'Hyderabad Rock Fest',
    venue: 'Hyderabad Arena',
    category: 'concert',
    startsAt: FUTURE,
    ticketPricePaise: 79900,
    seatsAvailable: 100,
    ...overrides,
  };
}

describe('Events API (e2e, real PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  }, 60000);

  beforeEach(async () => {
    await resetDatabase(prisma);
    await seedAdmin(prisma);
    adminToken = await loginAs(app, ADMIN.email, ADMIN.password);
    ({ token: userToken } = await registerUser(app, 'user@eventhub.local'));
  });

  afterAll(async () => {
    await app.close();
  });

  async function createEvent(overrides: Record<string, unknown> = {}) {
    const response = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventPayload(overrides))
      .expect(201);
    return response.body as { id: string; eventCode: string };
  }

  it('admin creates an event: 201 with ISO dates and paise price', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventPayload())
      .expect(201);
    expect(response.body.eventCode).toBe('CON-101');
    expect(response.body.category).toBe('concert');
    expect(response.body.startsAt).toBe(FUTURE);
    expect(response.body.ticketPricePaise).toBe(79900);
  });

  it('forbids normal users from creating events (403)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(eventPayload())
      .expect(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects a duplicate event code with 409', async () => {
    await createEvent();
    const response = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventPayload({ name: 'Copycat' }))
      .expect(409);
    expect(response.body.error.code).toBe('EVENT_CODE_ALREADY_EXISTS');
  });

  it('rejects invalid payloads with 400 details', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventPayload({ category: 'opera', ticketPricePaise: 79.5 }))
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.length).toBeGreaterThan(0);
  });

  it('lists upcoming events only, soonest first, paginated', async () => {
    await createEvent({
      eventCode: 'LATE-1',
      startsAt: '2027-02-01T10:00:00.000Z',
    });
    await createEvent({
      eventCode: 'SOON-1',
      startsAt: '2027-01-05T10:00:00.000Z',
    });
    await createEvent({
      eventCode: 'PAST-1',
      startsAt: '2020-01-01T10:00:00.000Z',
    });

    const page1 = await request(app.getHttpServer())
      .get('/api/events?page=1&limit=1')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(page1.body.total).toBe(2);
    expect(page1.body.data).toHaveLength(1);
    expect(page1.body.data[0].eventCode).toBe('SOON-1');
    expect(page1.body.page).toBe(1);
    expect(page1.body.limit).toBe(1);

    const page2 = await request(app.getHttpServer())
      .get('/api/events?page=2&limit=1')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(page2.body.data[0].eventCode).toBe('LATE-1');
  });

  it('searches with combined filters, case-insensitively', async () => {
    await createEvent();
    await createEvent({
      eventCode: 'CNF-202',
      name: 'DevCraft Conference',
      venue: 'HICC Convention',
      category: 'conference',
      ticketPricePaise: 249900,
    });

    const byQ = await request(app.getHttpServer())
      .get('/api/events/search?q=rock')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const byQBody = byQ.body as { data: { eventCode: string }[] };
    expect(byQBody.data.map((e) => e.eventCode)).toEqual(['CON-101']);

    const combined = await request(app.getHttpServer())
      .get(
        '/api/events/search?category=conference&venue=hicc&minPrice=200000&maxPrice=300000',
      )
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const combinedBody = combined.body as {
      data: { eventCode: string }[];
    };
    expect(combinedBody.data.map((e) => e.eventCode)).toEqual(['CNF-202']);

    const byDate = await request(app.getHttpServer())
      .get(
        '/api/events/search?dateFrom=2027-01-01T00:00:00.000Z&dateTo=2027-01-31T00:00:00.000Z',
      )
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(byDate.body.total).toBe(2);

    await request(app.getHttpServer())
      .get('/api/events/search?minPrice=5000&maxPrice=100')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(400);
  });

  it('updates an event: keeping its code works, stealing a code is 409', async () => {
    const first = await createEvent();
    await createEvent({ eventCode: 'CNF-202', name: 'Other' });

    const kept = await request(app.getHttpServer())
      .put(`/api/events/${first.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'CON-101', name: 'Renamed Fest' })
      .expect(200);
    expect(kept.body.name).toBe('Renamed Fest');

    const stolen = await request(app.getHttpServer())
      .put(`/api/events/${first.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'CNF-202' })
      .expect(409);
    expect(stolen.body.error.code).toBe('EVENT_CODE_ALREADY_EXISTS');
  });

  it('rejects seatsAvailable in PUT with 400 (seat policy)', async () => {
    const event = await createEvent();
    const response = await request(app.getHttpServer())
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seatsAvailable: 999 })
      .expect(400);
    expect(response.body.error.code).toBe('SEATS_UPDATE_NOT_ALLOWED');
  });

  it('forbids user update/delete (403) and 404s unknown events', async () => {
    const event = await createEvent();
    await request(app.getHttpServer())
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Nope' })
      .expect(403);
    await request(app.getHttpServer())
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
    const missing = await request(app.getHttpServer())
      .put('/api/events/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Ghost' })
      .expect(404);
    expect(missing.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('deletes an event with no bookings (204), then it is gone', async () => {
    const event = await createEvent();
    await request(app.getHttpServer())
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    const list = await request(app.getHttpServer())
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(list.body.total).toBe(0);
  });

  it('refuses to delete an event with confirmed bookings (409)', async () => {
    const event = await createEvent();
    await request(app.getHttpServer())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(201);
    const response = await request(app.getHttpServer())
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);
    expect(response.body.error.code).toBe('EVENT_HAS_CONFIRMED_BOOKINGS');
  });

  it('refuses to delete an event whose bookings are all cancelled (409, history preserved)', async () => {
    const event = await createEvent();
    const booked = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/bookings/${booked.body.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    // The only booking is cancelled, but it is still booking
    // history: deletion must be a clear 409, never a database
    // foreign-key 500, and the history must survive.
    const response = await request(app.getHttpServer())
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);
    expect(response.body.error.code).toBe('EVENT_HAS_BOOKING_HISTORY');
    expect(response.body.error.message).toMatch(/booking history/i);
    expect(response.body.error).toHaveProperty('details');

    const mine = await request(app.getHttpServer())
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const mineBody = mine.body as { id: string; status: string }[];
    expect(mineBody).toHaveLength(1);
    expect(mineBody[0].id).toBe(booked.body.id);
    expect(mineBody[0].status).toBe('CANCELLED');

    const list = await request(app.getHttpServer())
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(list.body.total).toBe(1);
    expect(list.body.data[0].id).toBe(event.id);
  });

  // Phase 4 hardening: invalid query input is rejected (400),
  // never silently clamped or ignored, so client bugs surface.
  it.each([
    ['bad category', '/api/events/search?category=opera'],
    ['invalid dateFrom', '/api/events/search?dateFrom=not-a-date'],
    ['invalid dateTo', '/api/events/search?dateTo=32-13-2027'],
    ['negative minPrice', '/api/events/search?minPrice=-5'],
    ['negative maxPrice', '/api/events/search?maxPrice=-1'],
    ['fractional price', '/api/events/search?minPrice=10.5'],
    [
      'dateFrom after dateTo',
      '/api/events/search?dateFrom=2027-02-01T00:00:00.000Z&dateTo=2027-01-01T00:00:00.000Z',
    ],
    ['page zero', '/api/events?page=0'],
    ['negative page', '/api/events?page=-1'],
    ['limit zero', '/api/events?limit=0'],
    ['limit above cap', '/api/events?limit=51'],
    ['non-numeric page', '/api/events?page=abc'],
    ['non-numeric limit', '/api/events/search?limit=many'],
    ['fractional limit', '/api/events?limit=2.5'],
  ])('rejects %s with 400 in the standard shape', async (_label, url) => {
    const response = await request(app.getHttpServer())
      .get(url)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.length).toBeGreaterThan(0);
  });

  it('search q matches the event code, case-insensitively', async () => {
    await createEvent();
    await createEvent({ eventCode: 'CNF-202', name: 'DevCraft Conference' });
    const response = await request(app.getHttpServer())
      .get('/api/events/search?q=cnf-202')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const body = response.body as { data: { eventCode: string }[] };
    expect(body.data.map((e) => e.eventCode)).toEqual(['CNF-202']);
  });

  it('add-seats on a past event is allowed, but booking stays blocked', async () => {
    const past = await createEvent({
      eventCode: 'PAST-9',
      startsAt: '2020-06-01T10:00:00.000Z',
      seatsAvailable: 5,
    });
    // Decision: inventory may still grow (e.g. correcting a
    // record); the past-event rule, not add-seats, blocks sales.
    const topped = await request(app.getHttpServer())
      .post(`/api/events/${past.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 })
      .expect(200);
    expect(topped.body.seatsAvailable).toBe(15);

    const booking = await request(app.getHttpServer())
      .post(`/api/events/${past.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(409);
    expect(booking.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });
});
