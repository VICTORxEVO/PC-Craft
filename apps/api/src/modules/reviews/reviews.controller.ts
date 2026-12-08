import type { Request, Response } from 'express';
import { reviewsService } from './reviews.service.js';

export const reviewsController = {
  async upsertForProduct(req: Request, res: Response) {
    const productId = String(req.params.id ?? '');
    const result = await reviewsService.upsertProductReview(
      productId,
      req.user!.sub,
      req.body
    );
    res.status(201).json(result);
  },

  async remove(req: Request, res: Response) {
    const reviewId = String(req.params.id ?? '');
    const result = await reviewsService.deleteReview(reviewId, {
      userId: req.user!.sub,
      isAdmin: req.user!.role === 'ADMIN',
    });
    res.status(200).json(result);
  },
};
