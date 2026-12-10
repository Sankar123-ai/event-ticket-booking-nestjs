import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import {
  BOOKINGS_REPOSITORY,
  EVENTS_REPOSITORY,
  USERS_REPOSITORY,
} from './../src/common/tokens';
import { FakeStore } from './fakes/fake-store';
import { InMemoryBookingsRepository } from './fakes/in-memory-bookings.repository';
import { InMemoryEventsRepository } from './fakes/in-memory-events.repository';
import { InMemoryUsersRepository } from './fakes/in-memory-users.repository';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    // Phase 2: repositories are bound to fakes until the Prisma
    // implementations arrive in Phase 3 (real-DB e2e replaces this).
    const store = new FakeStore();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(EVENTS_REPOSITORY)
      .useValue(new InMemoryEventsRepository(store))
      .overrideProvider(BOOKINGS_REPOSITORY)
      .useValue(new InMemoryBookingsRepository(store))
      .overrideProvider(USERS_REPOSITORY)
      .useValue(new InMemoryUsersRepository(store))
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  afterEach(async () => {
    await app.close();
  });
});
