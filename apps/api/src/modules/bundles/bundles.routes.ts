import { Router } from 'express';
import {
  CreateBundleInputSchema,
  UpdateBundleInputSchema,
} from '@ibuildit/shared';
import {
  optionalAuth,
  requireAdmin,
} from '../../middlewares/auth.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { bundlesController } from './bundles.controller.js';

export const bundlesRouter = Router();

bundlesRouter.get('/', optionalAuth, bundlesController.list);
bundlesRouter.get('/:slug', optionalAuth, bundlesController.getBySlug);

// Admin CRUD (Phase 9)
bundlesRouter.post(
  '/',
  requireAdmin,
  validateBody(CreateBundleInputSchema),
  bundlesController.create
);
bundlesRouter.patch(
  '/:id',
  requireAdmin,
  validateBody(UpdateBundleInputSchema),
  bundlesController.update
);
bundlesRouter.delete('/:id', requireAdmin, bundlesController.remove);
