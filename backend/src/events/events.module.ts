import { Module } from '@nestjs/common';
import { EVENTS_REPOSITORY } from '../common/tokens';
import { EventsService } from './events.service';
import { PrismaEventsRepository } from './prisma-events.repository';

// A Nest module ≈ a Spring @Configuration class grouping one
// feature's beans; `exports` ≈ beans other modules may inject.
@Module({
  providers: [
    EventsService,
    { provide: EVENTS_REPOSITORY, useClass: PrismaEventsRepository },
  ],
  exports: [EventsService, EVENTS_REPOSITORY],
})
export class EventsModule {}
