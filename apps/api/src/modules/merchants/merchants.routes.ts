import { Router } from 'express';
import {
  CreateMerchantInputSchema,
  UpdateMerchantInputSchema,
  UpdateMerchantOfferInputSchema,
  UpsertMerchantOfferInputSchema,
} from '@ibuildit/shared';
import {
  optionalAuth,
  requireAdmin,
} from '../../middlewares/auth.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { merchantsController } from './merchants.controller.js';

export const merchantsRouter = Router();

// Public Moroccan retailers listing
merchantsRouter.get('/', optionalAuth, merchantsController.list);

// Admin offers CRUD (mounted before /:id)
merchantsRouter.get('/offers', requireAdmin, merchantsController.listOffers);
merchantsRouter.post(
  '/offers',
  requireAdmin,
  validateBody(UpsertMerchantOfferInputSchema),
  merchantsController.upsertOffer
);
merchantsRouter.patch(
  '/offers/:id',
  requireAdmin,
  validateBody(UpdateMerchantOfferInputSchema),
  merchantsController.updateOffer
);
merchantsRouter.delete(
  '/offers/:id',
  requireAdmin,
  merchantsController.removeOffer
);

// Admin merchants CRUD
merchantsRouter.post(
  '/',
  requireAdmin,
  validateBody(CreateMerchantInputSchema),
  merchantsController.create
);
merchantsRouter.patch(
  '/:id',
  requireAdmin,
  validateBody(UpdateMerchantInputSchema),
  merchantsController.update
);
merchantsRouter.delete('/:id', requireAdmin, merchantsController.remove);
