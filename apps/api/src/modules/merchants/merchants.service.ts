import { Prisma, type Merchant, type MerchantOffer } from '@prisma/client';
import type {
  CreateMerchantInput,
  ScrapeStatus,
  UpdateMerchantInput,
  UpdateMerchantOfferInput,
  UpsertMerchantOfferInput,
} from '@ibuildit/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error.middleware.js';

function slugifyMerchant(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export type OfferWithMerchant = MerchantOffer & {
  merchant: Merchant;
};

export function serializeMerchantOffer(offer: OfferWithMerchant) {
  return {
    id: offer.id,
    productId: offer.productId,
    merchantId: offer.merchantId,
    productUrl: offer.productUrl,
    priceMad: offer.priceMad !== null ? Number(offer.priceMad) : null,
    originalPriceMad:
      offer.originalPriceMad !== null ? Number(offer.originalPriceMad) : null,
    stockStatus: offer.stockStatus,
    isManualOverride: offer.isManualOverride,
    isActive: offer.isActive,
    lastScrapedAt: offer.lastScrapedAt,
    scrapeStatus: offer.scrapeStatus,
    scrapeError: offer.scrapeError,
    merchant: {
      id: offer.merchant.id,
      name: offer.merchant.name,
      slug: offer.merchant.slug,
      websiteUrl: offer.merchant.websiteUrl,
      logoUrl: offer.merchant.logoUrl,
      city: offer.merchant.city,
      deliveryNotes: offer.merchant.deliveryNotes,
      isActive: offer.merchant.isActive,
    },
  };
}

export function sortOffersBestFirst<
  T extends { stockStatus: string; priceMad: number | null },
>(offers: T[]): T[] {
  const rank = (status: string) => {
    switch (status) {
      case 'IN_STOCK':
        return 0;
      case 'LOW_STOCK':
        return 1;
      case 'PREORDER':
        return 2;
      default:
        return 3;
    }
  };
  return [...offers].sort((a, b) => {
    const rDiff = rank(a.stockStatus) - rank(b.stockStatus);
    if (rDiff !== 0) return rDiff;
    if (a.priceMad === null && b.priceMad === null) return 0;
    if (a.priceMad === null) return 1;
    if (b.priceMad === null) return -1;
    return a.priceMad - b.priceMad;
  });
}

/**
 * Recomputes cached `Product.price` (lowest in-stock MAD offer, or lowest priced offer)
 * and `Product.stock` (`inStockOffersCount`) so SQL sorting & filtering stay fast.
 */
export async function recomputeProductOfferSummary(productId: string) {
  const activeOffers = await prisma.merchantOffer.findMany({
    where: {
      productId,
      isActive: true,
      merchant: { isActive: true },
    },
  });

  if (activeOffers.length === 0) {
    await prisma.product.update({
      where: { id: productId },
      data: { stock: 0 },
    });
    return;
  }

  const inStockOffers = activeOffers.filter(
    (o) => o.stockStatus === 'IN_STOCK' || o.stockStatus === 'LOW_STOCK'
  );
  const pricedInStock = inStockOffers.filter((o) => o.priceMad !== null);
  const pricedAll = activeOffers.filter((o) => o.priceMad !== null);
  const pricePool = pricedInStock.length > 0 ? pricedInStock : pricedAll;

  if (pricePool.length > 0) {
    const lowestPrice = Math.min(...pricePool.map((o) => Number(o.priceMad)));
    await prisma.product.update({
      where: { id: productId },
      data: {
        price: new Prisma.Decimal(lowestPrice.toFixed(2)),
        discountPrice: null,
        stock: inStockOffers.length,
      },
    });
  } else {
    await prisma.product.update({
      where: { id: productId },
      data: { stock: inStockOffers.length },
    });
  }
}

export const merchantsService = {
  async listMerchants(options?: { includeInactive?: boolean }) {
    const merchants = await prisma.merchant.findMany({
      where: options?.includeInactive ? {} : { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        offers: {
          where: { isActive: true },
          select: {
            id: true,
            stockStatus: true,
            scrapeStatus: true,
            lastScrapedAt: true,
          },
        },
      },
    });

    return merchants.map((m) => {
      const inStockCount = m.offers.filter(
        (o) => o.stockStatus === 'IN_STOCK' || o.stockStatus === 'LOW_STOCK'
      ).length;
      const failedCount = m.offers.filter(
        (o) => o.scrapeStatus === 'FAILED' || o.scrapeStatus === 'BLOCKED'
      ).length;

      return {
        id: m.id,
        name: m.name,
        slug: m.slug,
        websiteUrl: m.websiteUrl,
        logoUrl: m.logoUrl,
        city: m.city,
        deliveryNotes: m.deliveryNotes,
        isActive: m.isActive,
        scrapeSelectorConfig: m.scrapeSelectorConfig,
        offersCount: m.offers.length,
        inStockOffersCount: inStockCount,
        failedScrapesCount: failedCount,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
      };
    });
  },

  async createMerchant(input: CreateMerchantInput) {
    const baseSlug = input.slug ?? slugifyMerchant(input.name);
    const conflict = await prisma.merchant.findUnique({
      where: { slug: baseSlug },
      select: { id: true },
    });
    if (conflict) {
      throw new AppError(
        409,
        `Merchant slug "${baseSlug}" already exists`,
        'MERCHANT_SLUG_CONFLICT'
      );
    }

    return prisma.merchant.create({
      data: {
        name: input.name,
        slug: baseSlug,
        websiteUrl: input.websiteUrl,
        logoUrl: input.logoUrl ?? null,
        city: input.city ?? null,
        deliveryNotes: input.deliveryNotes ?? null,
        isActive: input.isActive,
        ...(input.scrapeSelectorConfig !== undefined
          ? {
              scrapeSelectorConfig:
                input.scrapeSelectorConfig as unknown as Prisma.InputJsonValue,
            }
          : {}),
      },
    });
  },

  async updateMerchant(id: string, input: UpdateMerchantInput) {
    const existing = await prisma.merchant.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Merchant not found', 'MERCHANT_NOT_FOUND');
    }

    const updated = await prisma.merchant.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.websiteUrl !== undefined
          ? { websiteUrl: input.websiteUrl }
          : {}),
        ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.deliveryNotes !== undefined
          ? { deliveryNotes: input.deliveryNotes }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.scrapeSelectorConfig !== undefined
          ? {
              scrapeSelectorConfig:
                input.scrapeSelectorConfig === null
                  ? Prisma.JsonNull
                  : (input.scrapeSelectorConfig as unknown as Prisma.InputJsonValue),
            }
          : {}),
      },
    });

    if (input.isActive !== undefined && input.isActive !== existing.isActive) {
      const affected = await prisma.merchantOffer.findMany({
        where: { merchantId: id },
        select: { productId: true },
      });
      const productIds = Array.from(new Set(affected.map((a) => a.productId)));
      for (const pid of productIds) {
        await recomputeProductOfferSummary(pid);
      }
    }

    return updated;
  },

  async deleteMerchant(id: string) {
    const existing = await prisma.merchant.findUnique({
      where: { id },
      include: { offers: { select: { productId: true } } },
    });
    if (!existing) {
      throw new AppError(404, 'Merchant not found', 'MERCHANT_NOT_FOUND');
    }

    const productIds = Array.from(
      new Set(existing.offers.map((o) => o.productId))
    );
    await prisma.merchant.delete({ where: { id } });

    for (const pid of productIds) {
      await recomputeProductOfferSummary(pid);
    }

    return { id, deleted: true };
  },

  async listOffers(filters: {
    productId?: string;
    merchantId?: string;
    scrapeStatus?: ScrapeStatus;
  }) {
    const offers = await prisma.merchantOffer.findMany({
      where: {
        ...(filters.productId ? { productId: filters.productId } : {}),
        ...(filters.merchantId ? { merchantId: filters.merchantId } : {}),
        ...(filters.scrapeStatus ? { scrapeStatus: filters.scrapeStatus } : {}),
      },
      orderBy: [{ priceMad: 'asc' }],
      include: {
        merchant: true,
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            category: true,
            brand: true,
          },
        },
      },
    });

    return offers.map((o) => ({
      ...serializeMerchantOffer(o),
      product: o.product,
    }));
  },

  async upsertOffer(input: UpsertMerchantOfferInput) {
    const [product, merchant] = await Promise.all([
      prisma.product.findUnique({
        where: { id: input.productId },
        select: { id: true },
      }),
      prisma.merchant.findUnique({
        where: { id: input.merchantId },
        select: { id: true },
      }),
    ]);

    if (!product) {
      throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
    }
    if (!merchant) {
      throw new AppError(404, 'Merchant not found', 'MERCHANT_NOT_FOUND');
    }

    const offer = await prisma.merchantOffer.upsert({
      where: {
        productId_merchantId: {
          productId: input.productId,
          merchantId: input.merchantId,
        },
      },
      create: {
        productId: input.productId,
        merchantId: input.merchantId,
        productUrl: input.productUrl,
        priceMad:
          input.priceMad != null
            ? new Prisma.Decimal(input.priceMad.toFixed(2))
            : null,
        originalPriceMad:
          input.originalPriceMad != null
            ? new Prisma.Decimal(input.originalPriceMad.toFixed(2))
            : null,
        stockStatus: input.stockStatus,
        isManualOverride: input.isManualOverride,
        isActive: input.isActive,
      },
      update: {
        productUrl: input.productUrl,
        priceMad:
          input.priceMad != null
            ? new Prisma.Decimal(input.priceMad.toFixed(2))
            : null,
        originalPriceMad:
          input.originalPriceMad != null
            ? new Prisma.Decimal(input.originalPriceMad.toFixed(2))
            : null,
        stockStatus: input.stockStatus,
        isManualOverride: input.isManualOverride,
        isActive: input.isActive,
      },
      include: { merchant: true },
    });

    await recomputeProductOfferSummary(input.productId);
    return serializeMerchantOffer(offer);
  },

  async updateOffer(id: string, input: UpdateMerchantOfferInput) {
    const existing = await prisma.merchantOffer.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Merchant offer not found', 'OFFER_NOT_FOUND');
    }

    const updated = await prisma.merchantOffer.update({
      where: { id },
      data: {
        ...(input.productUrl !== undefined
          ? { productUrl: input.productUrl }
          : {}),
        ...(input.priceMad !== undefined
          ? {
              priceMad:
                input.priceMad === null
                  ? null
                  : new Prisma.Decimal(input.priceMad.toFixed(2)),
            }
          : {}),
        ...(input.originalPriceMad !== undefined
          ? {
              originalPriceMad:
                input.originalPriceMad === null
                  ? null
                  : new Prisma.Decimal(input.originalPriceMad.toFixed(2)),
            }
          : {}),
        ...(input.stockStatus !== undefined
          ? { stockStatus: input.stockStatus }
          : {}),
        ...(input.isManualOverride !== undefined
          ? { isManualOverride: input.isManualOverride }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: { merchant: true },
    });

    await recomputeProductOfferSummary(existing.productId);
    return serializeMerchantOffer(updated);
  },

  async deleteOffer(id: string) {
    const existing = await prisma.merchantOffer.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Merchant offer not found', 'OFFER_NOT_FOUND');
    }

    await prisma.merchantOffer.delete({ where: { id } });
    await recomputeProductOfferSummary(existing.productId);

    return { id, deleted: true };
  },
};
