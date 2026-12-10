import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { loadEnv } from './common/env';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './auth/roles.guard';
import { BookingsModule } from './bookings/bookings.module';
import { CommonModule } from './common/common.module';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { EventsModule } from './events/events.module';
import { HealthController } from './health.controller';
import { UsersModule } from './users/users.module';

// Spring mapping: a NestJS module is roughly a Spring @Configuration
// class — it declares which controllers and providers (beans) exist
// and how they are wired together, similar to component scanning.
// APP_GUARD/APP_FILTER register global guards and the error filter
// (≈ Spring Security filter chain + @ControllerAdvice).
@Module({
  imports: [
    // Rate limiting ≈ a Bucket4j filter: only the auth routes opt
    // in (see AuthController), so booking traffic is never limited
    // by the credential-stuffing budget.
    ThrottlerModule.forRootAsync({
      useFactory: () => {
        const env = loadEnv();
        return {
          throttlers: [
            {
              name: 'auth',
              ttl: env.AUTH_THROTTLE_TTL_MS,
              limit: env.AUTH_THROTTLE_LIMIT,
            },
          ],
        };
      },
    }),
    CommonModule,
    AuthModule,
    EventsModule,
    BookingsModule,
    UsersModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule {}
