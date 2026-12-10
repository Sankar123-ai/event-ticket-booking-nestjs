import { z } from 'zod';
import { EventCategory } from '../common/domain-types';

const categorySchema = z.enum([
  EventCategory.CONCERT,
  EventCategory.CONFERENCE,
  EventCategory.SPORTS,
  EventCategory.THEATRE,
]);

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'must not be empty'),
  name: z.string().trim().min(1, 'must not be empty'),
  venue: z.string().trim().min(1, 'must not be empty'),
  category: categorySchema,
  startsAt: z.coerce.date({ error: 'must be a valid date' }),
  ticketPricePaise: z
    .number()
    .int('must be a whole number of paise')
    .min(0, 'must not be negative'),
  seatsAvailable: z
    .number()
    .int('must be a whole number')
    .min(0, 'must not be negative'),
});

export type CreateEventDto = z.infer<typeof createEventSchema>;

// seatsAvailable is declared (unknown) so it survives the pipe
// and reaches the service, which rejects it with the seat-policy
// error instead of the pipe silently stripping it.
export const updateEventSchema = createEventSchema
  .partial()
  .extend({ seatsAvailable: z.unknown().optional() });

export type UpdateEventDto = z.infer<typeof updateEventSchema>;

export const listEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;

export const searchEventsQuerySchema = listEventsQuerySchema
  .extend({
    q: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: categorySchema.optional(),
    dateFrom: z.coerce.date({ error: 'must be a valid date' }).optional(),
    dateTo: z.coerce.date({ error: 'must be a valid date' }).optional(),
    // Prices travel in paise at the API edge, like every other
    // money value in the backend.
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
  })
  .refine(
    (v) =>
      v.minPrice === undefined ||
      v.maxPrice === undefined ||
      v.minPrice <= v.maxPrice,
    { message: 'minPrice must not exceed maxPrice', path: ['minPrice'] },
  )
  .refine(
    (v) =>
      v.dateFrom === undefined ||
      v.dateTo === undefined ||
      v.dateFrom.getTime() <= v.dateTo.getTime(),
    { message: 'dateFrom must not be after dateTo', path: ['dateFrom'] },
  );

export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
