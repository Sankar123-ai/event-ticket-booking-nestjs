import { z } from 'zod';

// tickets/seats stay `unknown` at the pipe: the domain rules
// (validateTicketCount / validateAddSeats) own the precise
// error codes for non-integers, strings, zero and negatives.
export const bookTicketsSchema = z.object({
  tickets: z.unknown().optional(),
});

export type BookTicketsDto = z.infer<typeof bookTicketsSchema>;

export const addSeatsSchema = z.object({
  seats: z.unknown().optional(),
});

export type AddSeatsDto = z.infer<typeof addSeatsSchema>;
