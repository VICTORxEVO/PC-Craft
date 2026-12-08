import { Prisma } from '@prisma/client';
import {
  type AnyBuildPart,
  type CreateBundleInput,
  type UpdateBundleInput,
  evaluateBuildCompatibility,
} from '@ibuildit/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error.middleware.js';
import {
  productOffersInclude,
  serializeProduct,
} from '../products/products.service.js';
import { mediaStorageService } from '../uploads/uploads.service.js';

const bundleInclude = {
  items: {
    include: {
      product: {
        include: {
          images: {
            orderBy: [
              { isPrimary: 'desc' as const },
              { sortOrder: 'asc' as const },
            ],
          },
          offers: productOffersInclude,
        },
      },
    },
  },
} satisfies Prisma.PrebuiltBundleInclude;

export type LoadedBundle = Prisma.PrebuiltBundleGetPayload<{
  include: typeof bundleInclude;
}>;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

async function resolveUniqueBundleSlug(
  baseInput: string,
  excludeId?: string
): Promise<string> {
  const base = slugify(baseInput) || 'custom-bundle';
  let candidate = base;
  let counter = 2;

  while (true) {
    const existing = await prisma.prebuiltBundle.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || existing.id === excludeId) {
      return candidate;
    }
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

async function validateBundleItems(
  items: CreateBundleInput['items']
): Promise<void> {
  const productIds = Array.from(new Set(items.map((i) => i.productId)));
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const buildParts: AnyBuildPart[] = [];
  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product) {
      throw new AppError(
        400,
        `Bundle product "${item.productId}" not found`,
        'BUNDLE_PRODUCT_NOT_FOUND'
      );
    }
    if (product.category !== item.slotCategory) {
      throw new AppError(
        400,
        `Product "${product.name}" is a ${product.category}, not ${item.slotCategory}`,
        'BUNDLE_SLOT_MISMATCH'
      );
    }
    buildParts.push({
      id: product.id,
      name: product.name,
      category: product.category,
      specs: product.specs as never,
      quantity: item.quantity,
    });
  }

  const compatibility = evaluateBuildCompatibility(buildParts);
  if (!compatibility.isCompatible) {
    const firstError = compatibility.errors[0];
    throw new AppError(
      400,
      firstError
        ? `Incompatible bundle parts: ${firstError.message}`
        : 'Bundle contains incompatible hardware components',
      'BUNDLE_INCOMPATIBLE',
      { compatibility }
    );
  }
}

export function serializeBundle(bundle: LoadedBundle) {
  const bundlePriceCents = Math.round(Number(bundle.bundlePrice) * 100);
  let partsTotalCents = 0;
  let availableStock = bundle.items.length > 0 ? Number.MAX_SAFE_INTEGER : 0;

  const buildParts: AnyBuildPart[] = [];

  const serializedItems = bundle.items.map((item) => {
    const serializedProd = serializeProduct(item.product);
    const unitEffectiveCents = Math.round(serializedProd.effectivePrice * 100);
    partsTotalCents += unitEffectiveCents * item.quantity;

    if (!item.product.isActive) {
      availableStock = 0;
    } else {
      const possibleUnits = Math.floor(item.product.stock / item.quantity);
      availableStock = Math.min(availableStock, possibleUnits);
    }

    buildParts.push({
      id: item.product.id,
      name: item.product.name,
      category: item.product.category,
      specs: item.product.specs as never,
      quantity: item.quantity,
    });

    return {
      id: item.id,
      slotCategory: item.slotCategory,
      quantity: item.quantity,
      product: serializedProd,
    };
  });

  if (availableStock === Number.MAX_SAFE_INTEGER) {
    availableStock = 0;
  }

  const savingsAmountCents = Math.max(0, partsTotalCents - bundlePriceCents);
  const partsTotal = partsTotalCents / 100;
  const bundlePrice = bundlePriceCents / 100;
  const savingsAmount = savingsAmountCents / 100;
  const savingsPercent =
    partsTotalCents > 0
      ? Math.round((savingsAmountCents / partsTotalCents) * 100)
      : 0;

  const compatibility = evaluateBuildCompatibility(buildParts);

  return {
    id: bundle.id,
    name: bundle.name,
    slug: bundle.slug,
    tagline: bundle.tagline,
    description: bundle.description,
    targetTier: bundle.targetTier,
    bundlePrice,
    partsTotal,
    savingsAmount,
    savingsPercent,
    coverImageUrl: bundle.coverImageUrl,
    imageProvider: bundle.imageProvider,
    imageStorageKey: bundle.imageStorageKey,
    isFeatured: bundle.isFeatured,
    isActive: bundle.isActive,
    availableStock,
    inStock: availableStock > 0 && bundle.isActive,
    estimatedWattage: compatibility.wattageBreakdown.estimatedTotalWatts,
    recommendedPsuWatts: compatibility.wattageBreakdown.recommendedPsuWatts,
    isCompatible: compatibility.isCompatible,
    compatibility,
    items: serializedItems,
    createdAt: bundle.createdAt,
    updatedAt: bundle.updatedAt,
  };
}

export const bundlesService = {
  async listBundles(filters: {
    targetTier?: string;
    featured?: boolean;
    includeInactive?: boolean;
  }) {
    const bundles = await prisma.prebuiltBundle.findMany({
      where: {
        ...(filters.includeInactive ? {} : { isActive: true }),
        ...(filters.targetTier ? { targetTier: filters.targetTier } : {}),
        ...(filters.featured !== undefined
          ? { isFeatured: filters.featured }
          : {}),
      },
      orderBy: [{ isFeatured: 'desc' }, { bundlePrice: 'asc' }],
      include: bundleInclude,
    });

    return bundles.map(serializeBundle);
  },

  async getBundleBySlug(slug: string, options?: { includeInactive?: boolean }) {
    const bundle = await prisma.prebuiltBundle.findUnique({
      where: { slug },
      include: bundleInclude,
    });

    if (!bundle || (!bundle.isActive && !options?.includeInactive)) {
      throw new AppError(404, 'Pre-built bundle not found', 'BUNDLE_NOT_FOUND');
    }

    return serializeBundle(bundle);
  },

  async createBundle(input: CreateBundleInput) {
    await validateBundleItems(input.items);
    const slug = await resolveUniqueBundleSlug(input.slug ?? input.name);

    const created = await prisma.prebuiltBundle.create({
      data: {
        name: input.name,
        slug,
        tagline: input.tagline,
        description: input.description,
        targetTier: input.targetTier,
        bundlePrice: input.bundlePrice,
        coverImageUrl: input.coverImageUrl,
        imageProvider: input.imageProvider,
        imageStorageKey: input.imageStorageKey ?? null,
        isFeatured: input.isFeatured,
        isActive: input.isActive,
        items: {
          create: input.items.map((item) => ({
            productId: item.productId,
            slotCategory: item.slotCategory,
            quantity: item.quantity,
          })),
        },
      },
      include: bundleInclude,
    });

    return serializeBundle(created);
  },

  async updateBundle(id: string, input: UpdateBundleInput) {
    const existing = await prisma.prebuiltBundle.findUnique({
      where: { id },
      include: bundleInclude,
    });

    if (!existing) {
      throw new AppError(404, 'Pre-built bundle not found', 'BUNDLE_NOT_FOUND');
    }

    if (input.items) {
      await validateBundleItems(input.items);
    }

    const nextSlug = input.slug
      ? await resolveUniqueBundleSlug(input.slug, id)
      : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      if (input.items) {
        await tx.bundleItem.deleteMany({ where: { bundleId: id } });
      }

      return tx.prebuiltBundle.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
          ...(input.tagline !== undefined ? { tagline: input.tagline } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.targetTier !== undefined
            ? { targetTier: input.targetTier }
            : {}),
          ...(input.bundlePrice !== undefined
            ? { bundlePrice: input.bundlePrice }
            : {}),
          ...(input.coverImageUrl !== undefined
            ? { coverImageUrl: input.coverImageUrl }
            : {}),
          ...(input.imageProvider !== undefined
            ? { imageProvider: input.imageProvider }
            : {}),
          ...(input.imageStorageKey !== undefined
            ? { imageStorageKey: input.imageStorageKey }
            : {}),
          ...(input.isFeatured !== undefined
            ? { isFeatured: input.isFeatured }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.items
            ? {
                items: {
                  create: input.items.map((item) => ({
                    productId: item.productId,
                    slotCategory: item.slotCategory,
                    quantity: item.quantity,
                  })),
                },
              }
            : {}),
        },
        include: bundleInclude,
      });
    });

    return serializeBundle(updated);
  },

  async deleteBundle(id: string) {
    const existing = await prisma.prebuiltBundle.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new AppError(404, 'Pre-built bundle not found', 'BUNDLE_NOT_FOUND');
    }

    await prisma.prebuiltBundle.delete({ where: { id } });

    if (existing.imageStorageKey) {
      await mediaStorageService.deleteMedia({
        storageProvider: existing.imageProvider,
        storageKey: existing.imageStorageKey,
      });
    }

    return { id, deleted: true };
  },
};
