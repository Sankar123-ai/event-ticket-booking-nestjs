import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/decorators';

/** Liveness probe for load balancers and smoke tests. */
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  health() {
    return { status: 'ok' };
  }
}
