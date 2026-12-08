import { Router } from 'express';
import {
  SaveCustomBuildInputSchema,
  UpdateCustomBuildInputSchema,
  ValidateBuildInputSchema,
} from '@ibuildit/shared';
import {
  optionalAuth,
  requireAuth,
} from '../../middlewares/auth.middleware.js';
import { createRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import { uploadSingleImage } from '../../middlewares/upload.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { builderController } from './builder.controller.js';

const saveBuildRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  code: 'BUILD_SAVE_RATE_LIMITED',
  message: 'Too many saved builds created recently. Please try again shortly.',
});

const buildImageUploadRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  code: 'BUILD_IMAGE_UPLOAD_RATE_LIMITED',
  message: 'Too many build photos uploaded recently. Please wait a few minutes.',
});

export const builderRouter = Router();

builderRouter.post(
  '/validate',
  validateBody(ValidateBuildInputSchema),
  builderController.validate
);
builderRouter.post(
  '/',
  saveBuildRateLimiter,
  optionalAuth,
  validateBody(SaveCustomBuildInputSchema),
  builderController.create
);

// Public Community Showcase & Authenticated Saved Builds (must precede /:slug)
builderRouter.get('/community', optionalAuth, builderController.listCommunity);
builderRouter.get('/mine', requireAuth, builderController.listMine);
builderRouter.get('/:slug', optionalAuth, builderController.getBySlug);

// Community Upvotes & Rate-Limited Build Photo Uploads (Phase 10)
builderRouter.post('/:id/like', requireAuth, builderController.toggleLike);
builderRouter.post(
  '/:id/images',
  requireAuth,
  buildImageUploadRateLimiter,
  uploadSingleImage('file'),
  builderController.uploadShowcaseImage
);

builderRouter.patch(
  '/:id',
  requireAuth,
  validateBody(UpdateCustomBuildInputSchema),
  builderController.update
);
builderRouter.delete('/:id', requireAuth, builderController.remove);
