import { Module } from '@nestjs/common';
import { BOOKINGS_REPOSITORY } from '../common/tokens';
import { EventsModule } from '../events/events.module';
import { BookingsService } from './bookings.service';
import { PrismaBookingsRepository } from './prisma-bookings.repository';

@Module({
  imports: [EventsModule],
  providers: [
    BookingsService,
    { provide: BOOKINGS_REPOSITORY, useClass: PrismaBookingsRepository },
  ],
  exports: [BookingsService],
})
export class BookingsModule {}
