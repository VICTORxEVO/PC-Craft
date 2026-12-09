import { Router } from 'express';
import {
  LoginInputSchema,
  RegisterInputSchema,
  UpdateProfileInputSchema,
} from '@ibuildit/shared';
import { optionalAuth, requireAuth } from '../../middlewares/auth.middleware.js';
import { authRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { authController } from './auth.controller.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validateBody(RegisterInputSchema),
  authController.register
);
authRouter.post(
  '/login',
  authRateLimiter,
  validateBody(LoginInputSchema),
  authController.login
);
authRouter.post('/refresh', authController.refresh);
authRouter.post('/logout', optionalAuth, authController.logout);
authRouter.post('/logout-all', requireAuth, authController.logoutAll);
authRouter.get('/me', requireAuth, authController.me);
authRouter.patch(
  '/profile',
  requireAuth,
  validateBody(UpdateProfileInputSchema),
  authController.updateProfile
);
