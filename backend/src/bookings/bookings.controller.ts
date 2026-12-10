import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators';
import { PublicUser, Role } from '../common/domain-types';
import { toBookingResponse, toEventResponse } from '../common/http-mappers';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { EventsService } from '../events/events.service';
import {
  AddSeatsDto,
  addSeatsSchema,
  BookTicketsDto,
  bookTicketsSchema,
} from './bookings.schemas';
import { BookingsService } from './bookings.service';

/**
 * Booking routes nested under /events. A second controller on
 * the same prefix keeps EventsController free of booking
 * concerns (Nest merges routes across modules).
 */
@Controller('events')
export class EventBookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly events: EventsService,
  ) {}

  @Post(':id/book')
  async book(
    @CurrentUser() user: PublicUser,
    @Param('id') eventId: string,
    @Body(new ZodValidationPipe(bookTicketsSchema)) dto: BookTicketsDto,
  ) {
    const booking = await this.bookings.bookTickets(
      user.id,
      eventId,
      dto.tickets as number,
    );
    const event = await this.events.getEvent(eventId);
    return toBookingResponse(booking, event);
  }

  @Roles(Role.ADMIN)
  @HttpCode(200)
  @Post(':id/add-seats')
  async addSeats(
    @Param('id') eventId: string,
    @Body(new ZodValidationPipe(addSeatsSchema)) dto: AddSeatsDto,
  ) {
    const event = await this.events.addSeats(eventId, dto.seats as number);
    return toEventResponse(event);
  }
}
