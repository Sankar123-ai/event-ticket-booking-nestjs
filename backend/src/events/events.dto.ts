import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** OpenAPI documentation DTOs for events (zod validates at runtime). */
export class CreateEventRequestDto {
  @ApiProperty({ example: 'CON-101', description: 'Unique event code' })
  eventCode!: string;

  @ApiProperty({ example: 'Hyderabad Rock Fest' })
  name!: string;

  @ApiProperty({ example: 'Hyderabad Arena' })
  venue!: string;

  @ApiProperty({ enum: ['concert', 'conference', 'sports', 'theatre'] })
  category!: string;

  @ApiProperty({ format: 'date-time', example: '2027-01-20T18:00:00.000Z' })
  startsAt!: string;

  @ApiProperty({
    example: 79900,
    description: 'Ticket price in paise (integer, never float)',
  })
  ticketPricePaise!: number;

  @ApiProperty({ example: 100, minimum: 0 })
  seatsAvailable!: number;
}

export class UpdateEventRequestDto {
  @ApiPropertyOptional({ example: 'CON-101' })
  eventCode?: string;

  @ApiPropertyOptional({ example: 'Hyderabad Rock Fest' })
  name?: string;

  @ApiPropertyOptional({ example: 'Hyderabad Arena' })
  venue?: string;

  @ApiPropertyOptional({
    enum: ['concert', 'conference', 'sports', 'theatre'],
  })
  category?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  startsAt?: string;

  @ApiPropertyOptional({ example: 79900 })
  ticketPricePaise?: number;
}

export class EventResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'CON-101' })
  eventCode!: string;

  @ApiProperty({ example: 'Hyderabad Rock Fest' })
  name!: string;

  @ApiProperty({ example: 'Hyderabad Arena' })
  venue!: string;

  @ApiProperty({ enum: ['concert', 'conference', 'sports', 'theatre'] })
  category!: string;

  @ApiProperty({ format: 'date-time' })
  startsAt!: string;

  @ApiProperty({ example: 79900 })
  ticketPricePaise!: number;

  @ApiProperty({ example: 100 })
  seatsAvailable!: number;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class PagedEventsResponseDto {
  @ApiProperty({ type: [EventResponseDto] })
  data!: EventResponseDto[];

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 12 })
  limit!: number;
}
