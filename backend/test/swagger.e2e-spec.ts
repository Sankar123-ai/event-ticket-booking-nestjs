import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './e2e-helpers';

/**
 * Phase 4 API documentation (≈ springdoc-openapi): the OpenAPI
 * document must describe every route family and the bearer
 * security scheme, and the UI must serve at /api/docs.
 */
describe('Swagger / OpenAPI (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  }, 60000);

  afterAll(async () => {
    await app.close();
    void prisma;
  });

  it('serves the OpenAPI JSON with auth, events and bookings paths', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);
    const doc = response.body as {
      info: { title: string; version: string };
      paths: Record<string, unknown>;
      components?: { securitySchemes?: Record<string, { type: string }> };
    };
    expect(doc.info.title).toBe('EventHub API');
    const paths = Object.keys(doc.paths).join(' ');
    expect(paths).toContain('auth/register');
    expect(paths).toContain('auth/login');
    expect(paths).toContain('events');
    expect(paths).toContain('events/search');
    expect(paths).toContain('book');
    expect(paths).toContain('add-seats');
    expect(paths).toContain('bookings/me');
    expect(paths).toContain('cancel');
    expect(paths).toContain('health');
    const schemes = doc.components?.securitySchemes ?? {};
    expect(Object.values(schemes).some((s) => s.type === 'http')).toBe(true);
  });

  it('serves the Swagger UI HTML at /api/docs', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/docs')
      .expect(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.text.toLowerCase()).toContain('swagger');
  });
});
