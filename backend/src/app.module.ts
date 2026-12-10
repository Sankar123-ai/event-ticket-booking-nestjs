import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { BookingsModule } from './bookings/bookings.module';
import { CommonModule } from './common/common.module';
import { EventsModule } from './events/events.module';
import { UsersModule } from './users/users.module';

// Spring mapping: a NestJS module is roughly a Spring @Configuration
// class — it declares which controllers and providers (beans) exist
// and how they are wired together, similar to component scanning.
@Module({
  imports: [CommonModule, EventsModule, BookingsModule, UsersModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
