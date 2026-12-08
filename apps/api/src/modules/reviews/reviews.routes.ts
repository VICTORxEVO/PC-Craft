import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { reviewsController } from './reviews.controller.js';

export const reviewsRouter = Router();

reviewsRouter.delete('/:id', requireAuth, reviewsController.remove);
