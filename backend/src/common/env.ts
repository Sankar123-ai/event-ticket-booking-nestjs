import { z } from 'zod';

/**
 * Startup environment validation (≈ Spring's @ConfigurationProperties
 * validation): the process fails fast with a clear message instead
 * of starting half-configured and failing on the first request.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  // Auth rate limiting (≈ Bucket4j): attempts per IP per window.
  AUTH_THROTTLE_LIMIT: z.coerce.number().int().min(1).default(10),
  AUTH_THROTTLE_TTL_MS: z.coerce.number().int().min(1000).default(60000),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

export function loadEnv(): Env {
  if (!cached) {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
      const problems = result.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ');
      throw new Error(`Invalid environment configuration: ${problems}`);
    }
    cached = result.data;
  }
  return cached;
}
