import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'must not be empty'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('must be a valid email address')),
  password: z.string().min(8, 'must be at least 8 characters'),
});

export type RegisterDto = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('must be a valid email address')),
  password: z.string().min(1, 'must not be empty'),
});

export type LoginDto = z.infer<typeof loginSchema>;
