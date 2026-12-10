import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { toEventResponse } from '../common/http-mappers';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { EventsService } from './events.service';

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

type ListQuery = z.infer<typeof listQuerySchema>;

/** Thin HTTP layer for events (≈ a Spring @RestController). */
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  async listUpcoming(
    @Query(new ZodValidationPipe(listQuerySchema)) query: ListQuery,
  ) {
    const page = await this.events.listUpcomingEvents(query);
    return { ...page, data: page.data.map(toEventResponse) };
  }
}
