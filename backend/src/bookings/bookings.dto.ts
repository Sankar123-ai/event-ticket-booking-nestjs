import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** OpenAPI documentation DTOs for bookings (zod validates at runtime). */
export class BookTicketsRequestDto {
  @ApiProperty({
    example: 2,
    description: 'Whole number of tickets, at least 1',
  })
  tickets!: number;
}

export class AddSeatsRequestDto {
  @ApiProperty({ example: 50, description: 'Positive whole number of seats' })
  seats!: number;
}

export class EventSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'CON-101' })
  eventCode!: string;

  @ApiProperty({ example: 'Hyderabad Rock Fest' })
  name!: string;

  @ApiProperty({ example: 'Hyderabad Arena' })
  venue!: string;

  @ApiProperty({ format: 'date-time' })
  startsAt!: string;
}

export class BookingResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ format: 'uuid' })
  eventId!: string;

  @ApiProperty({ example: 2 })
  tickets!: number;

  @ApiProperty({
    example: 159800,
    description: 'Price snapshot at booking time, in paise',
  })
  totalPricePaise!: number;

  @ApiProperty({ format: 'date-time' })
  bookedAt!: string;

  @ApiProperty({ enum: ['CONFIRMED', 'CANCELLED'] })
  status!: string;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  cancelledAt!: string | null;

  @ApiProperty({ type: EventSummaryDto })
  event!: EventSummaryDto;
}
