import { Router } from 'express';
import {
  CreateProductInputSchema,
  CreateReviewInputSchema,
  UpdateProductInputSchema,
} from '@ibuildit/shared';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
} from '../../middlewares/auth.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { reviewsController } from '../reviews/reviews.controller.js';
import { productsController } from './products.controller.js';

export const productsRouter = Router();

productsRouter.get('/facets', productsController.facets);
productsRouter.get('/', optionalAuth, productsController.list);
productsRouter.get('/:slug', optionalAuth, productsController.getBySlug);

// Customer Verified Buyer Reviews (Phase 9)
productsRouter.post(
  '/:id/reviews',
  requireAuth,
  validateBody(CreateReviewInputSchema),
  reviewsController.upsertForProduct
);

// Admin CRUD
productsRouter.post(
  '/',
  requireAdmin,
  validateBody(CreateProductInputSchema),
  productsController.create
);
productsRouter.patch(
  '/:id',
  requireAdmin,
  validateBody(UpdateProductInputSchema),
  productsController.update
);
productsRouter.delete('/:id', requireAdmin, productsController.remove);
