import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from './auth/decorators';

/** Liveness probe for load balancers and smoke tests. */
@ApiTags('health')
@Controller('health')
export class HealthController {
  @ApiOperation({ summary: 'Liveness probe' })
  @ApiResponse({ status: 200, schema: { example: { status: 'ok' } } })
  @Public()
  @Get()
  health() {
    return { status: 'ok' };
  }
}
