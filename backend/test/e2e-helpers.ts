import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/common/prisma.service';

/**
 * Shared e2e setup. The app under test is the real AppModule
 * against the real test PostgreSQL (TEST_DATABASE_URL): tests
 * truncate all tables before each suite and seed an admin
 * directly through Prisma (the proper seed script is Phase 6).
 */
export async function createTestApp(): Promise<{
  app: INestApplication<App>;
  prisma: PrismaService;
}> {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  return { app, prisma: moduleRef.get(PrismaService) };
}

export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE',
  );
}

export const ADMIN = {
  name: 'Admin',
  email: 'admin@eventhub.local',
  password: 'Admin@123',
};

export async function seedAdmin(prisma: PrismaService): Promise<string> {
  const passwordHash = await bcrypt.hash(ADMIN.password, 10);
  const admin = await prisma.user.create({
    data: {
      id: '99999999-9999-4999-8999-999999999999',
      name: ADMIN.name,
      email: ADMIN.email,
      passwordHash,
      role: 'ADMIN',
      createdAt: new Date(),
    },
  });
  return admin.id;
}

export async function loginAs(
  app: INestApplication<App>,
  email: string,
  password: string,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);
  return (response.body as { accessToken: string }).accessToken;
}

export async function registerUser(
  app: INestApplication<App>,
  email: string,
  password = 'User@12345',
  name = 'Demo User',
): Promise<{ id: string; token: string }> {
  const response = await request(app.getHttpServer())
    .post('/api/auth/register')
    .send({ name, email, password })
    .expect(201);
  const body = response.body as {
    accessToken: string;
    user: { id: string };
  };
  return { id: body.user.id, token: body.accessToken };
}
