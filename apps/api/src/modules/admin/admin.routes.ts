import { Router } from 'express';
import {
  TriggerDiscoveryInputSchema,
  TriggerScrapeInputSchema,
  UpdateOrderStatusInputSchema,
} from '@ibuildit/shared';
import { requireAdmin } from '../../middlewares/auth.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { adminController } from './admin.controller.js';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

adminRouter.get('/stats', adminController.stats);
adminRouter.get('/orders', adminController.listOrders);
adminRouter.patch(
  '/orders/:id/status',
  validateBody(UpdateOrderStatusInputSchema),
  adminController.updateOrderStatus
);
adminRouter.post('/orders/expire-overdue', adminController.expireOverdue);
adminRouter.post(
  '/scraper/sync',
  validateBody(TriggerScrapeInputSchema),
  adminController.syncScraper
);
adminRouter.post(
  '/scraper/discover',
  validateBody(TriggerDiscoveryInputSchema),
  adminController.discoverOffers
);
