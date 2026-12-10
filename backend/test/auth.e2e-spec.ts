import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/common/prisma.service';
import {
  ADMIN,
  createTestApp,
  loginAs,
  resetDatabase,
  seedAdmin,
} from './e2e-helpers';

describe('Auth API (e2e, real PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  }, 60000);

  beforeEach(async () => {
    await resetDatabase(prisma);
    await seedAdmin(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers a user: 201, token + user, never leaks the hash', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Demo User',
        email: 'user@eventhub.local',
        password: 'User@12345',
      })
      .expect(201);
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.body.user.email).toBe('user@eventhub.local');
    expect(response.body.user.role).toBe('USER');
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  it('rejects a duplicate email with 409 in the standard error shape', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ name: 'A', email: 'dup@eventhub.local', password: 'User@12345' })
      .expect(201);
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ name: 'B', email: 'dup@eventhub.local', password: 'User@12345' })
      .expect(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    expect(response.body.error.message).toContain('dup@eventhub.local');
  });

  it('rejects a weak password and a bad email with 400 details', async () => {
    const weak = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ name: 'A', email: 'a@eventhub.local', password: 'short' })
      .expect(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');
    expect(weak.body.error.details.length).toBeGreaterThan(0);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'User@12345' })
      .expect(400);
  });

  it('logs in with correct credentials and returns a JWT', async () => {
    const token = await loginAs(app, ADMIN.email, ADMIN.password);
    expect(token.split('.')).toHaveLength(3);
  });

  it('rejects wrong credentials with the same 401 for unknown emails', async () => {
    const wrongPassword = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: ADMIN.email, password: 'Wrong@12345' })
      .expect(401);
    const unknownEmail = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'ghost@eventhub.local', password: 'User@12345' })
      .expect(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownEmail.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassword.body.error.message).toBe(
      unknownEmail.body.error.message,
    );
  });

  it('protects routes: 401 without a token and with a garbage token', async () => {
    const noToken = await request(app.getHttpServer())
      .get('/api/events')
      .expect(401);
    expect(noToken.body.error.code).toBe('UNAUTHORIZED');

    await request(app.getHttpServer())
      .get('/api/events')
      .set('Authorization', 'Bearer not-a-real-token')
      .expect(401);
  });

  it('serves the public health endpoint without a token', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(response.body.status).toBe('ok');
  });
});
