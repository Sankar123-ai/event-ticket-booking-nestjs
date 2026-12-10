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

/**
 * Phase 4 error-shape hardening: routing and body-parsing
 * failures must use the same { error: { code, message, details } }
 * envelope as domain errors, never Express/Nest defaults.
 */
describe('Error shape hardening (e2e, real PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await resetDatabase(prisma);
    await seedAdmin(prisma);
    adminToken = await loginAs(app, ADMIN.email, ADMIN.password);
  }, 60000);

  afterAll(async () => {
    await app.close();
  });

  it('unknown route -> 404 NOT_FOUND in the standard shape', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/this-route-does-not-exist')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.error.message).toEqual(expect.any(String));
    expect(response.body.error.details).toEqual([]);
  });

  it('unknown route without a token -> still 404 shape, no HTML', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/this-route-does-not-exist')
      .expect(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('malformed JSON body -> 400 VALIDATION_ERROR in the standard shape', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "a@b.c", ')
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toBe('Malformed JSON body');
    expect(response.body.error.details).toEqual([]);
  });

  it('wrong method on a known path -> 404 shape (no route matches)', async () => {
    const response = await request(app.getHttpServer())
      .patch('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
