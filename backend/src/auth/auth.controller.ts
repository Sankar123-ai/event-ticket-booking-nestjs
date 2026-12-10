import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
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
@UseGuards(ThrottlerGuard)
@Throttle({ auth: {} })
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) dto: RegisterDto,
  ) {
    return this.auth.register(dto);
  }

  @Public()
  @HttpCode(200)
  @Post('login')
  async login(@Body(new ZodValidationPipe(loginSchema)) dto: LoginDto) {
    return this.auth.login(dto);
  }
}
