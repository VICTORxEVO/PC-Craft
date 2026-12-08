import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error.middleware.js';
import {
  productOffersInclude,
  serializeProduct,
} from '../products/products.service.js';

export const wishlistService = {
  async listWishlist(userId: string) {
    const rows = await prisma.wishlistItem.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          include: {
            images: {
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            },
            offers: productOffersInclude,
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      productId: row.productId,
      createdAt: row.createdAt,
      product: serializeProduct(row.product),
    }));
  },

  async addToWishlist(userId: string, productId: string) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, isActive: true },
    });

    if (!product || !product.isActive) {
      throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
    }

    const row = await prisma.wishlistItem.upsert({
      where: {
        userId_productId: { userId, productId },
      },
      create: { userId, productId },
      update: {},
      include: {
        product: {
          include: {
            images: {
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            },
            offers: productOffersInclude,
          },
        },
      },
    });

    return {
      id: row.id,
      productId: row.productId,
      createdAt: row.createdAt,
      product: serializeProduct(row.product),
    };
  },

  async removeFromWishlist(userId: string, productId: string) {
    await prisma.wishlistItem.deleteMany({
      where: { userId, productId },
    });
    return { productId, removed: true };
  },
};
