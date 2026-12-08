import type { Request, Response } from 'express';
import { wishlistService } from './wishlist.service.js';

export const wishlistController = {
  async list(req: Request, res: Response) {
    const items = await wishlistService.listWishlist(req.user!.sub);
    res.status(200).json({ items });
  },

  async add(req: Request, res: Response) {
    const productId = String(req.params.productId ?? '');
    const item = await wishlistService.addToWishlist(req.user!.sub, productId);
    res.status(201).json({ item });
  },

  async remove(req: Request, res: Response) {
    const productId = String(req.params.productId ?? '');
    const result = await wishlistService.removeFromWishlist(
      req.user!.sub,
      productId
    );
    res.status(200).json(result);
  },
};
