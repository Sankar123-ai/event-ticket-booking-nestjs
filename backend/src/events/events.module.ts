import { Module } from '@nestjs/common';
import { phase3Placeholder } from '../common/phase3-placeholder';
import { EVENTS_REPOSITORY } from '../common/tokens';
import { EventsService } from './events.service';

// A Nest module ≈ a Spring @Configuration class grouping one
// feature's beans; `exports` ≈ beans other modules may inject.
@Module({
  providers: [
    EventsService,
    {
      provide: EVENTS_REPOSITORY,
      useFactory: () => phase3Placeholder('EventsRepository'),
    },
  ],
  exports: [EventsService, EVENTS_REPOSITORY],
})
export class EventsModule {}
