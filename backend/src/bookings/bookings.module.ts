import { Module } from '@nestjs/common';
import { phase3Placeholder } from '../common/phase3-placeholder';
import { BOOKINGS_REPOSITORY } from '../common/tokens';
import { EventsModule } from '../events/events.module';
import { BookingsService } from './bookings.service';

@Module({
  imports: [EventsModule],
  providers: [
    BookingsService,
    {
      provide: BOOKINGS_REPOSITORY,
      useFactory: () => phase3Placeholder('BookingsRepository'),
    },
  ],
  exports: [BookingsService],
})
export class BookingsModule {}
