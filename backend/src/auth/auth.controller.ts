import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ApiErrorResponseDto } from '../common/error.dto';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import {
  AuthResponseDto,
  LoginRequestDto,
  RegisterRequestDto,
} from './auth.dto';
import { AuthService } from './auth.service';
import {
  LoginDto,
  loginSchema,
  RegisterDto,
  registerSchema,
} from './auth.schemas';
import { Public } from './decorators';

/**
 * Thin HTTP layer for auth (≈ a Spring @RestController). The
 * 'auth' throttler (env: AUTH_THROTTLE_LIMIT per
 * AUTH_THROTTLE_TTL_MS, default 10/min/IP) guards credential
 * endpoints against brute force; excess attempts get 429.
 */
@ApiTags('auth')
@UseGuards(ThrottlerGuard)
@Throttle({ auth: {} })
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @ApiOperation({ summary: 'Register a new user (always role USER)' })
  @ApiBody({ type: RegisterRequestDto })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({
    status: 409,
    type: ApiErrorResponseDto,
    description: 'Email already registered',
  })
  @ApiResponse({
    status: 429,
    type: ApiErrorResponseDto,
    description: 'Rate limited',
  })
  @Public()
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) dto: RegisterDto,
  ) {
    return this.auth.register(dto);
  }

  @ApiOperation({ summary: 'Log in and receive a JWT' })
  @ApiBody({ type: LoginRequestDto })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 400, type: ApiErrorResponseDto })
  @ApiResponse({
    status: 401,
    type: ApiErrorResponseDto,
    description: 'Invalid credentials',
  })
  @ApiResponse({
    status: 429,
    type: ApiErrorResponseDto,
    description: 'Rate limited',
  })
  @Public()
  @HttpCode(200)
  @Post('login')
  async login(@Body(new ZodValidationPipe(loginSchema)) dto: LoginDto) {
    return this.auth.login(dto);
  }
}
