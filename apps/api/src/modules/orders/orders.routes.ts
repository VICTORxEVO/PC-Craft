import { Router } from 'express';
import {
  CreateCodOrderInputSchema,
  OrderQuoteInputSchema,
} from '@ibuildit/shared';
import {
  optionalAuth,
  requireAuth,
} from '../../middlewares/auth.middleware.js';
import { createRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { ordersController } from './orders.controller.js';

const codCheckoutRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  code: 'COD_RATE_LIMITED',
  message:
    'Too many Cash on Delivery checkout attempts from this IP. Please try again in 15 minutes.',
});

const orderTrackingRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  code: 'ORDER_LOOKUP_RATE_LIMITED',
  message: 'Too many order lookup attempts. Please wait a moment and try again.',
});

export const ordersRouter = Router();

ordersRouter.post(
  '/quote',
  validateBody(OrderQuoteInputSchema),
  ordersController.quote
);
ordersRouter.post(
  '/cod',
  codCheckoutRateLimiter,
  optionalAuth,
  validateBody(CreateCodOrderInputSchema),
  ordersController.createCod
);
ordersRouter.get('/mine', requireAuth, ordersController.listMine);
ordersRouter.get(
  '/:orderNumber',
  orderTrackingRateLimiter,
  optionalAuth,
  ordersController.getByOrderNumber
);
ordersRouter.patch('/:id/cancel', optionalAuth, ordersController.cancel);
