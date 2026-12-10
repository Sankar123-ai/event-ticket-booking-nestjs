import { ApiProperty } from '@nestjs/swagger';

/**
 * OpenAPI shapes for the standard error envelope. These classes
 * exist only to document the contract (≈ springdoc DTOs); zod
 * schemas remain the runtime validation source of truth.
 */
export class ApiErrorBodyDto {
  @ApiProperty({ example: 'VALIDATION_ERROR' })
  code!: string;

  @ApiProperty({ example: 'Validation failed' })
  message!: string;

  @ApiProperty({ type: [String], example: ['email: must be valid'] })
  details!: string[];
}

export class ApiErrorResponseDto {
  @ApiProperty({ type: ApiErrorBodyDto })
  error!: ApiErrorBodyDto;
}
