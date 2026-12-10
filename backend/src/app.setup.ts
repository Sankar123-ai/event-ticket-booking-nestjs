import { INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { loadEnv } from './common/env';

/**
 * Shared HTTP setup used by main.ts and by e2e tests, so the
 * tested app is configured exactly like the deployed one
 * (≈ a Spring WebMvcConfigurer shared across profiles).
 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: loadEnv().CORS_ORIGIN });
  // Helmet ≈ Spring Security's default response headers: nosniff,
  // frame protection, no X-Powered-By. The CSP allows inline
  // script/style so the Swagger UI at /api/docs keeps working
  // while everything else stays same-origin.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
        },
      },
    }),
  );
}
