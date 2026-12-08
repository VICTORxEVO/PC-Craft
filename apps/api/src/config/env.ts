import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    DIRECT_URL: z.string().optional(),
    CORS_ORIGIN: z.string().default('http://localhost:3000'),

    JWT_ACCESS_SECRET: z
      .string()
      .default('ibuildit-dev-access-secret-change-in-production-2026'),
    JWT_REFRESH_SECRET: z
      .string()
      .default('ibuildit-dev-refresh-secret-change-in-production-2026'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

    DEFAULT_SHIPPING_FEE: z.coerce.number().nonnegative().default(15),
    FREE_SHIPPING_THRESHOLD: z.coerce.number().nonnegative().default(500),
    COD_MAX_PENDING_PER_PHONE_OR_IP: z.coerce
      .number()
      .int()
      .positive()
      .default(2),
    COD_PENDING_EXPIRY_HOURS: z.coerce.number().positive().default(48),

    DEFAULT_UPLOAD_PROVIDER: z.enum(['LOCAL', 'SUPABASE']).default('LOCAL'),
    ALLOW_LOCAL_UPLOADS_IN_PROD: z
      .string()
      .default('false')
      .transform((v) => v.trim().toLowerCase() === 'true'),
    PUBLIC_API_URL: z.string().default('http://localhost:4000'),

    SUPABASE_URL: z.string().default(''),
    SUPABASE_SERVICE_ROLE_KEY: z.string().default(''),
    SUPABASE_STORAGE_BUCKET: z.string().default('ibuildit-media'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (
        data.JWT_ACCESS_SECRET.length < 32 ||
        data.JWT_ACCESS_SECRET.includes('change-in-production')
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message:
            'Production JWT_ACCESS_SECRET must be a custom secret of at least 32 characters',
        });
      }
      if (
        data.JWT_REFRESH_SECRET.length < 32 ||
        data.JWT_REFRESH_SECRET.includes('change-in-production')
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message:
            'Production JWT_REFRESH_SECRET must be a custom secret of at least 32 characters',
        });
      }
    }
  });

export const env = EnvSchema.parse(process.env);
export type AppEnv = typeof env;
