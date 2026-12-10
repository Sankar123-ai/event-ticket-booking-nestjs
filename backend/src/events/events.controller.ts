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
import { Roles } from '../auth/decorators';
import { Role } from '../common/domain-types';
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
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Roles(Role.ADMIN)
  @Post()
  async create(
    @Body(new ZodValidationPipe(createEventSchema)) dto: CreateEventDto,
  ) {
    return toEventResponse(await this.events.createEvent(dto));
  }

  @Get()
  async listUpcoming(
    @Query(new ZodValidationPipe(listEventsQuerySchema))
    query: ListEventsQuery,
  ) {
    const page = await this.events.listUpcomingEvents(query);
    return { ...page, data: page.data.map(toEventResponse) };
  }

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

  @Roles(Role.ADMIN)
  @HttpCode(204)
  @Delete(':id')
  async remove(@Param('id') id: string): Promise<void> {
    await this.events.deleteEvent(id);
  }
}
