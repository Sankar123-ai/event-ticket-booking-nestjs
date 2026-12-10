import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp, resetDatabase, seedAdmin } from './e2e-helpers';

/**
 * Phase 4 security middleware (≈ Spring Security response
 * headers + a Bucket4j-style rate-limit filter on auth routes).
 * The throttler limits are tightened through env for this suite
 * only, so the other suites keep the roomy test defaults.
 */
describe('Security middleware (e2e, real PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const previousLimit = process.env.AUTH_THROTTLE_LIMIT;
  const previousTtl = process.env.AUTH_THROTTLE_TTL_MS;

  beforeAll(async () => {
    process.env.AUTH_THROTTLE_LIMIT = '3';
    process.env.AUTH_THROTTLE_TTL_MS = '60000';
    ({ app, prisma } = await createTestApp());
    await resetDatabase(prisma);
    await seedAdmin(prisma);
  }, 60000);

  afterAll(async () => {
    await app.close();
    if (previousLimit === undefined) delete process.env.AUTH_THROTTLE_LIMIT;
    else process.env.AUTH_THROTTLE_LIMIT = previousLimit;
    if (previousTtl === undefined) delete process.env.AUTH_THROTTLE_TTL_MS;
    else process.env.AUTH_THROTTLE_TTL_MS = previousTtl;
  });

  it('sets helmet security headers on API responses', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBeDefined();
    expect(response.headers['content-security-policy']).toBeDefined();
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('rate-limits login attempts: 429 in the standard error shape', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'admin@eventhub.local', password: 'Wrong@12345' });

    await attempt().expect(401);
    await attempt().expect(401);
    await attempt().expect(401);
    const limited = await attempt().expect(429);
    expect(limited.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(limited.body.error.message).toEqual(expect.any(String));
    expect(limited.body.error.details).toEqual([]);
  });

  it('does not throttle non-auth routes with the auth limit', async () => {
    for (let i = 0; i < 5; i += 1) {
      await request(app.getHttpServer()).get('/api/health').expect(200);
    }
  });
});
