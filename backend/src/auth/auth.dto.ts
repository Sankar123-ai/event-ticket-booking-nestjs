import { ApiProperty } from '@nestjs/swagger';

/** OpenAPI documentation DTOs for auth (zod validates at runtime). */
export class RegisterRequestDto {
  @ApiProperty({ example: 'Demo User' })
  name!: string;

  @ApiProperty({ example: 'user@eventhub.local' })
  email!: string;

  @ApiProperty({ example: 'User@12345', minLength: 8 })
  password!: string;
}

export class LoginRequestDto {
  @ApiProperty({ example: 'user@eventhub.local' })
  email!: string;

  @ApiProperty({ example: 'User@12345' })
  password!: string;
}

export class UserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Demo User' })
  name!: string;

  @ApiProperty({ example: 'user@eventhub.local' })
  email!: string;

  @ApiProperty({ enum: ['USER', 'ADMIN'] })
  role!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class AuthResponseDto {
  @ApiProperty({ description: 'JWT bearer token' })
  accessToken!: string;

  @ApiProperty({ type: UserResponseDto })
  user!: UserResponseDto;
}
