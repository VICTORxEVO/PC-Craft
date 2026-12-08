import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export interface RateLimiterConfig {
  windowMs: number;
  max: number;
  message: string;
  code?: string;
}

export function createRateLimiter(config: RateLimiterConfig) {
  return rateLimit({
    windowMs: config.windowMs,
    max: config.max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) =>
      env.NODE_ENV === 'test' && req.headers['x-enforce-rate-limit'] !== 'true',
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: config.code ?? 'RATE_LIMITED',
          message: config.message,
        },
      });
    },
  });
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  code: 'AUTH_RATE_LIMITED',
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
});

export const apiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 400,
  code: 'API_RATE_LIMITED',
  message: 'Too many requests. Please slow down and try again shortly.',
});
