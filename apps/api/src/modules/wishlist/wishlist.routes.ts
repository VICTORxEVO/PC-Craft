import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { wishlistController } from './wishlist.controller.js';

export const wishlistRouter = Router();

wishlistRouter.use(requireAuth);

wishlistRouter.get('/', wishlistController.list);
wishlistRouter.post('/:productId', wishlistController.add);
wishlistRouter.delete('/:productId', wishlistController.remove);
