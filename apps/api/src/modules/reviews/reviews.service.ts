import type { Prisma } from '@prisma/client';
import type { CreateReviewInput } from '@ibuildit/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error.middleware.js';

async function recalculateProductRating(
  tx: Prisma.TransactionClient,
  productId: string
) {
  const agg = await tx.review.aggregate({
    where: { productId },
    _avg: { rating: true },
    _count: { _all: true },
  });

  const reviewCount = agg._count._all;
  const averageRating =
    reviewCount > 0 && agg._avg.rating != null
      ? Math.round(agg._avg.rating * 100) / 100
      : 0;

  await tx.product.update({
    where: { id: productId },
    data: {
      averageRating,
      reviewCount,
    },
  });

  return { averageRating, reviewCount };
}

export const reviewsService = {
  async upsertProductReview(
    productId: string,
    userId: string,
    input: CreateReviewInput
  ) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, isActive: true },
    });

    if (!product || !product.isActive) {
      throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
    }

    // Automatically verify whether the user has a DELIVERED COD order containing this product
    const deliveredMatch = await prisma.order.findFirst({
      where: {
        userId,
        status: 'DELIVERED',
        items: {
          some: { productId },
        },
      },
      select: { id: true },
    });

    const isVerifiedPurchase = Boolean(deliveredMatch);

    return prisma.$transaction(async (tx) => {
      const review = await tx.review.upsert({
        where: {
          productId_userId: { productId, userId },
        },
        create: {
          productId,
          userId,
          rating: input.rating,
          title: input.title,
          comment: input.comment,
          isVerifiedPurchase,
        },
        update: {
          rating: input.rating,
          title: input.title,
          comment: input.comment,
          isVerifiedPurchase,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              avatarUrl: true,
            },
          },
        },
      });

      const productStats = await recalculateProductRating(tx, productId);

      return { review, productStats };
    });
  },

  async deleteReview(
    reviewId: string,
    actor: { userId: string; isAdmin: boolean }
  ) {
    const existing = await prisma.review.findUnique({
      where: { id: reviewId },
      select: { id: true, productId: true, userId: true },
    });

    if (!existing) {
      throw new AppError(404, 'Review not found', 'REVIEW_NOT_FOUND');
    }

    if (existing.userId !== actor.userId && !actor.isAdmin) {
      throw new AppError(
        403,
        'You do not have permission to delete this review',
        'FORBIDDEN'
      );
    }

    return prisma.$transaction(async (tx) => {
      await tx.review.delete({ where: { id: reviewId } });
      const productStats = await recalculateProductRating(
        tx,
        existing.productId
      );
      return { id: reviewId, deleted: true, productStats };
    });
  },
};
