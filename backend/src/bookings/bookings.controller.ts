import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators';
import { PublicUser, Role } from '../common/domain-types';
import { ApiErrorResponseDto } from '../common/error.dto';
import { EventResponseDto } from '../events/events.dto';
import {
  AddSeatsRequestDto,
  BookingResponseDto,
  BookTicketsRequestDto,
} from './bookings.dto';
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
@ApiTags('bookings')
@ApiBearerAuth()
@Controller('events')
export class EventBookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly events: EventsService,
  ) {}

  @ApiOperation({ summary: 'Book tickets for an event' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Event id' })
  @ApiBody({ type: BookTicketsRequestDto })
  @ApiResponse({ status: 201, type: BookingResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
  @ApiResponse({
    status: 409,
    type: ApiErrorResponseDto,
    description: 'Insufficient seats or event already started',
  })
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

  @ApiOperation({ summary: 'Add seats to an event (admin only)' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Event id' })
  @ApiBody({ type: AddSeatsRequestDto })
  @ApiResponse({ status: 200, type: EventResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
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
@ApiTags('bookings')
@ApiBearerAuth()
@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly events: EventsService,
  ) {}

  @ApiOperation({ summary: "List the caller's bookings with event summaries" })
  @ApiResponse({ status: 200, type: [BookingResponseDto] })
  @Get('me')
  async myBookings(@CurrentUser() user: PublicUser) {
    const mine = await this.bookings.listMyBookings(user.id);
    return Promise.all(
      mine.map(async (booking) =>
        toBookingResponse(booking, await this.events.getEvent(booking.eventId)),
      ),
    );
  }

  @ApiOperation({
    summary: 'Cancel a booking (owner only, before the event starts)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Booking id' })
  @ApiResponse({ status: 200, type: BookingResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
  @ApiResponse({ status: 409, type: ApiErrorResponseDto })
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
