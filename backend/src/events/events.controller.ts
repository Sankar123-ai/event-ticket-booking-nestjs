import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators';
import { Role } from '../common/domain-types';
import { ApiErrorResponseDto } from '../common/error.dto';
import {
  CreateEventRequestDto,
  EventResponseDto,
  PagedEventsResponseDto,
  UpdateEventRequestDto,
} from './events.dto';
import { toEventResponse } from '../common/http-mappers';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import {
  CreateEventDto,
  createEventSchema,
  ListEventsQuery,
  listEventsQuerySchema,
  SearchEventsQuery,
  searchEventsQuerySchema,
  UpdateEventDto,
  updateEventSchema,
} from './events.schemas';
import { EventsService, UpdateEventInput } from './events.service';

/** Thin HTTP layer for events (≈ a Spring @RestController). */
@ApiTags('events')
@ApiBearerAuth()
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @ApiOperation({ summary: 'Create an event (admin only)' })
  @ApiBody({ type: CreateEventRequestDto })
  @ApiResponse({ status: 201, type: EventResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({
    status: 409,
    type: ApiErrorResponseDto,
    description: 'Event code already exists',
  })
  @Roles(Role.ADMIN)
  @Post()
  async create(
    @Body(new ZodValidationPipe(createEventSchema)) dto: CreateEventDto,
  ) {
    return toEventResponse(await this.events.createEvent(dto));
  }

  @ApiOperation({ summary: 'List upcoming events, soonest first, paginated' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 12,
    description: '1-50',
  })
  @ApiResponse({ status: 200, type: PagedEventsResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @Get()
  async listUpcoming(
    @Query(new ZodValidationPipe(listEventsQuerySchema))
    query: ListEventsQuery,
  ) {
    const page = await this.events.listUpcomingEvents(query);
    return { ...page, data: page.data.map(toEventResponse) };
  }

  @ApiOperation({ summary: 'Search upcoming events with combinable filters' })
  @ApiQuery({
    name: 'q',
    required: false,
    type: String,
    description: 'Matches name or event code, case-insensitive',
  })
  @ApiQuery({ name: 'venue', required: false, type: String })
  @ApiQuery({
    name: 'category',
    required: false,
    enum: ['concert', 'conference', 'sports', 'theatre'],
  })
  @ApiQuery({
    name: 'dateFrom',
    required: false,
    type: String,
    format: 'date-time',
  })
  @ApiQuery({
    name: 'dateTo',
    required: false,
    type: String,
    format: 'date-time',
  })
  @ApiQuery({
    name: 'minPrice',
    required: false,
    type: Number,
    description: 'Paise',
  })
  @ApiQuery({
    name: 'maxPrice',
    required: false,
    type: Number,
    description: 'Paise',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 12,
    description: '1-50',
  })
  @ApiResponse({ status: 200, type: PagedEventsResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @Get('search')
  async search(
    @Query(new ZodValidationPipe(searchEventsQuerySchema))
    query: SearchEventsQuery,
  ) {
    const page = await this.events.searchEvents({
      page: query.page,
      limit: query.limit,
      q: query.q,
      venue: query.venue,
      category: query.category,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      minPricePaise: query.minPrice,
      maxPricePaise: query.maxPrice,
    });
    return { ...page, data: page.data.map(toEventResponse) };
  }

  @ApiOperation({
    summary: 'Update an event (admin only); seatsAvailable is rejected',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateEventRequestDto })
  @ApiResponse({ status: 200, type: EventResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
  @ApiResponse({ status: 409, type: ApiErrorResponseDto })
  @Roles(Role.ADMIN)
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateEventSchema)) dto: UpdateEventDto,
  ) {
    // The service rejects a present seatsAvailable key with the
    // seat-policy error; the cast only bridges the pipe DTO type.
    return toEventResponse(
      await this.events.updateEvent(id, dto as UpdateEventInput),
    );
  }

  @ApiOperation({
    summary:
      'Delete an event (admin only); 409 if any bookings exist (history is preserved)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 403, type: ApiErrorResponseDto })
  @ApiResponse({ status: 404, type: ApiErrorResponseDto })
  @ApiResponse({ status: 409, type: ApiErrorResponseDto })
  @Roles(Role.ADMIN)
  @HttpCode(204)
  @Delete(':id')
  async remove(@Param('id') id: string): Promise<void> {
    await this.events.deleteEvent(id);
  }
}
