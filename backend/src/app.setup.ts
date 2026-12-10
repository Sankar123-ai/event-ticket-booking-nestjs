import { INestApplication } from '@nestjs/common';
import { loadEnv } from './common/env';

/**
 * Shared HTTP setup used by main.ts and by e2e tests, so the
 * tested app is configured exactly like the deployed one
 * (≈ a Spring WebMvcConfigurer shared across profiles).
 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: loadEnv().CORS_ORIGIN });
}
