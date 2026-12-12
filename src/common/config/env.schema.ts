import { z } from 'zod';

const MIN_JWT_SECRET_LENGTH = 32;
const DEFAULT_PORT = 3000;
const DEFAULT_JWT_EXPIRES_IN = '2h';
const DEFAULT_DEV_CORS_ORIGINS = 'http://localhost:5173,http://localhost:3001';
const JWT_DURATION_PATTERN = /^\d+(ms|s|m|h|d)$/;
const DEFAULT_THROTTLE_LIMIT = 100;
const DEFAULT_LOGIN_THROTTLE_LIMIT = 5;
const DEFAULT_THROTTLE_TTL_SECONDS = 60;

const optionalString = z
  .string()
  .optional()
  .transform((value) => (value === undefined || value.trim() === '' ? undefined : value.trim()));

const databaseUrlSchema = z
  .string()
  .min(1)
  .refine((value) => /^postgres(ql)?:\/\//.test(value), 'must be a postgres:// or postgresql:// URL');

const booleanStringSchema = z.enum(['true', 'false']).transform((value) => value === 'true');

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(DEFAULT_PORT),
  DATABASE_URL: databaseUrlSchema,
  /** Comma-separated. Required in production; defaults to local dev origins elsewhere. */
  CORS_ORIGINS: optionalString,
  /** `/docs` and `/docs-json`. Defaults to on outside production and off in production. */
  SWAGGER_ENABLED: booleanStringSchema.optional(),
  JWT_SECRET: z.string().min(MIN_JWT_SECRET_LENGTH, `must be at least ${MIN_JWT_SECRET_LENGTH} characters`),
  JWT_EXPIRES_IN: z
    .string()
    .default(DEFAULT_JWT_EXPIRES_IN)
    .refine((value) => JWT_DURATION_PATTERN.test(value), 'must look like 15m, 2h or 7d'),
  /** Global per-IP limit: requests per window. */
  THROTTLE_LIMIT: z.coerce.number().int().min(1).default(DEFAULT_THROTTLE_LIMIT),
  THROTTLE_TTL_SECONDS: z.coerce.number().int().min(1).default(DEFAULT_THROTTLE_TTL_SECONDS),
  /** Stricter per-IP limit on `POST /admin/auth/login`. */
  LOGIN_THROTTLE_LIMIT: z.coerce.number().int().min(1).default(DEFAULT_LOGIN_THROTTLE_LIMIT),
  LOGIN_THROTTLE_TTL_SECONDS: z.coerce.number().int().min(1).default(DEFAULT_THROTTLE_TTL_SECONDS),
  LLM_PROVIDER: optionalString,
  LLM_API_KEY: optionalString,
  LLM_MODEL_CLASSIFY: optionalString,
  LLM_MODEL_WRITE: optionalString,
  /** Used only by `npm run db:seed:admin`. */
  ADMIN_EMAIL: optionalString,
  ADMIN_PASSWORD: optionalString,
});

export const envSchema = rawEnvSchema
  .refine((env) => env.NODE_ENV !== 'production' || env.CORS_ORIGINS !== undefined, {
    path: ['CORS_ORIGINS'],
    message: 'is required when NODE_ENV=production',
  })
  .transform((env) => ({
    ...env,
    CORS_ORIGINS: (env.CORS_ORIGINS ?? DEFAULT_DEV_CORS_ORIGINS)
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
    SWAGGER_ENABLED: env.SWAGGER_ENABLED ?? env.NODE_ENV !== 'production',
  }));

export type Env = z.infer<typeof envSchema>;
