import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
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

/** The caller's own bookings: list and cancel. */
@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly events: EventsService,
  ) {}

  @Get('me')
  async myBookings(@CurrentUser() user: PublicUser) {
    const mine = await this.bookings.listMyBookings(user.id);
    return Promise.all(
      mine.map(async (booking) =>
        toBookingResponse(booking, await this.events.getEvent(booking.eventId)),
      ),
    );
  }

  @HttpCode(200)
  @Post(':id/cancel')
  async cancel(
    @CurrentUser() user: PublicUser,
    @Param('id') bookingId: string,
  ) {
    const cancelled = await this.bookings.cancelBooking(user.id, bookingId);
    const event = await this.events.getEvent(cancelled.eventId);
    return toBookingResponse(cancelled, event);
  }
}
