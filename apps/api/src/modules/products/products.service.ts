import crypto from 'node:crypto';
import { Prisma, type Product, type ProductImage } from '@prisma/client';
import {
  type CreateProductInput,
  type HardwareCategory,
  type ProductFilterQuery,
  type ProductImageInput,
  type UpdateProductInput,
  validateSpecsByCategory,
} from '@ibuildit/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error.middleware.js';
import {
  type OfferWithMerchant,
  serializeMerchantOffer,
  sortOffersBestFirst,
} from '../merchants/merchants.service.js';
import { mediaStorageService } from '../uploads/uploads.service.js';

export const productOffersInclude = {
  where: {
    isActive: true,
    merchant: { isActive: true },
  },
  include: {
    merchant: true,
  },
  orderBy: { priceMad: 'asc' as const },
};

type ProductWithImages = Product & {
  images: ProductImage[];
  offers?: OfferWithMerchant[];
};

export function serializeProduct(product: ProductWithImages) {
  const serializedOffers = sortOffersBestFirst(
    (product.offers ?? []).map(serializeMerchantOffer)
  );
  const inStockOffers = serializedOffers.filter(
    (o) => o.stockStatus === 'IN_STOCK' || o.stockStatus === 'LOW_STOCK'
  );
  const bestOffer =
    inStockOffers.find((o) => o.priceMad !== null) ??
    inStockOffers[0] ??
    serializedOffers.find((o) => o.priceMad !== null) ??
    serializedOffers[0] ??
    null;

  const price = Number(product.price);
  const discountPrice =
    product.discountPrice !== null ? Number(product.discountPrice) : null;
  const lowestPriceMad =
    bestOffer && bestOffer.priceMad !== null
      ? bestOffer.priceMad
      : discountPrice ?? price;
  const pricedValues = serializedOffers
    .map((o) => o.priceMad)
    .filter((v): v is number => v !== null);
  const highestPriceMad =
    pricedValues.length > 0 ? Math.max(...pricedValues) : lowestPriceMad;
  const effectivePrice = lowestPriceMad;

  const sortedImages = [...product.images].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    return a.sortOrder - b.sortOrder;
  });

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    brand: product.brand,
    category: product.category,
    description: product.description,
    price,
    discountPrice,
    effectivePrice,
    lowestPriceMad,
    highestPriceMad,
    stock: product.stock,
    inStockOffersCount: inStockOffers.length,
    offersCount: serializedOffers.length,
    bestOffer,
    offers: serializedOffers,
    specs: product.specs as Record<string, unknown>,
    averageRating: product.averageRating,
    reviewCount: product.reviewCount,
    isFeatured: product.isFeatured,
    isActive: product.isActive,
    primaryImageUrl: sortedImages[0]?.url ?? null,
    images: sortedImages.map((img) => ({
      id: img.id,
      url: img.url,
      storageProvider: img.storageProvider,
      storageKey: img.storageKey,
      altText: img.altText,
      isPrimary: img.isPrimary,
      sortOrder: img.sortOrder,
    })),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

/**
 * SQL counterpart of `serializeProduct().effectivePrice` for a "Product" row
 * aliased as `p`, so sorting, filtering and totals use the price shoppers see.
 * Must pick the same offer as `bestOffer` above: in-stock offers first (priced
 * before unpriced), then any priced offer, falling back to the reference price.
 */
export const effectivePriceSql = Prisma.sql`COALESCE(
  (
    SELECT mo."priceMad"
    FROM "MerchantOffer" mo
    JOIN "Merchant" m ON m."id" = mo."merchantId"
    WHERE mo."productId" = p."id"
      AND mo."isActive" = TRUE
      AND m."isActive" = TRUE
    ORDER BY
      CASE
        WHEN mo."stockStatus" IN ('IN_STOCK', 'LOW_STOCK')
          THEN CASE WHEN mo."priceMad" IS NOT NULL THEN 0 ELSE 1 END
        WHEN mo."priceMad" IS NOT NULL THEN 2
        ELSE 3
      END,
      CASE mo."stockStatus"
        WHEN 'IN_STOCK' THEN 0
        WHEN 'LOW_STOCK' THEN 1
        WHEN 'PREORDER' THEN 2
        ELSE 3
      END,
      mo."priceMad" ASC NULLS LAST
    LIMIT 1
  ),
  p."discountPrice",
  p."price"
)`;

function slugifyName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return base || `part-${crypto.randomBytes(3).toString('hex')}`;
}

async function resolveUniqueProductSlug(
  desiredSlug: string | undefined,
  name: string,
  excludeProductId?: string
): Promise<string> {
  if (desiredSlug) {
    const conflict = await prisma.product.findFirst({
      where: {
        slug: desiredSlug,
        ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
      },
      select: { id: true },
    });
    if (conflict) {
      throw new AppError(
        409,
        `Product slug "${desiredSlug}" is already in use`,
        'SLUG_CONFLICT'
      );
    }
    return desiredSlug;
  }

  const base = slugifyName(name);
  const conflict = await prisma.product.findFirst({
    where: {
      slug: base,
      ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
    },
    select: { id: true },
  });

  if (!conflict) return base;
  return `${base}-${crypto.randomBytes(2).toString('hex')}`;
}

function normalizeImageInputs(images: ProductImageInput[]) {
  if (images.length === 0) return [];
  const hasExplicitPrimary = images.some((img) => img.isPrimary);
  return images.map((img, index) => ({
    url: img.url,
    storageProvider: img.storageProvider ?? 'EXTERNAL_URL',
    storageKey: img.storageKey ?? null,
    altText: img.altText ?? null,
    isPrimary: hasExplicitPrimary ? img.isPrimary : index === 0,
    sortOrder: img.sortOrder ?? index,
  }));
}

function buildOrderBySql(sort: ProductFilterQuery['sort']): Prisma.Sql {
  switch (sort) {
    case 'price_asc':
      return Prisma.sql`${effectivePriceSql} ASC, p."id" ASC`;
    case 'price_desc':
      return Prisma.sql`${effectivePriceSql} DESC, p."id" DESC`;
    case 'rating_desc':
      return Prisma.sql`p."averageRating" DESC, p."reviewCount" DESC, p."id" DESC`;
    case 'name_asc':
      return Prisma.sql`p."name" ASC, p."id" ASC`;
    case 'newest':
    default:
      return Prisma.sql`p."createdAt" DESC, p."id" DESC`;
  }
}

export const productsService = {
  async listProducts(
    filters: ProductFilterQuery,
    options?: { includeInactive?: boolean }
  ) {
    const conditions: Prisma.Sql[] = [];

    if (!options?.includeInactive) {
      conditions.push(Prisma.sql`p."isActive" = TRUE`);
    }

    if (filters.category) {
      conditions.push(
        Prisma.sql`p."category" = ${filters.category}::"HardwareCategory"`
      );
    }

    if (filters.isFeatured !== undefined) {
      conditions.push(Prisma.sql`p."isFeatured" = ${filters.isFeatured}`);
    }

    if (filters.inStock !== undefined) {
      const hasInStockOfferSql = Prisma.sql`EXISTS (
        SELECT 1 FROM "MerchantOffer" mo
        JOIN "Merchant" m ON m."id" = mo."merchantId"
        WHERE mo."productId" = p."id"
          AND mo."isActive" = true
          AND m."isActive" = true
          AND mo."stockStatus" IN ('IN_STOCK', 'LOW_STOCK')
      )`;
      const hasAnyActiveOfferSql = Prisma.sql`EXISTS (
        SELECT 1 FROM "MerchantOffer" mo
        JOIN "Merchant" m ON m."id" = mo."merchantId"
        WHERE mo."productId" = p."id"
          AND mo."isActive" = true
          AND m."isActive" = true
      )`;
      const isAvailableSql = Prisma.sql`(CASE WHEN ${hasAnyActiveOfferSql} THEN ${hasInStockOfferSql} ELSE p."stock" > 0 END)`;
      conditions.push(
        filters.inStock
          ? isAvailableSql
          : Prisma.sql`NOT ${isAvailableSql}`
      );
    }

    if (filters.brands && filters.brands.length > 0) {
      conditions.push(Prisma.sql`p."brand" = ANY(${filters.brands}::text[])`);
    }

    if (filters.minPrice !== undefined) {
      conditions.push(
        Prisma.sql`${effectivePriceSql} >= ${filters.minPrice}`
      );
    }

    if (filters.maxPrice !== undefined) {
      conditions.push(
        Prisma.sql`${effectivePriceSql} <= ${filters.maxPrice}`
      );
    }

    if (filters.merchantSlug) {
      conditions.push(
        Prisma.sql`EXISTS (
          SELECT 1
          FROM "MerchantOffer" mo
          INNER JOIN "Merchant" m ON m."id" = mo."merchantId"
          WHERE mo."productId" = p."id"
            AND mo."isActive" = TRUE
            AND m."isActive" = TRUE
            AND m."slug" = ${filters.merchantSlug}
        )`
      );
    }

    if (filters.q) {
      const pattern = `%${filters.q}%`;
      conditions.push(
        Prisma.sql`(
          p."name" ILIKE ${pattern}
          OR p."brand" ILIKE ${pattern}
          OR p."sku" ILIKE ${pattern}
          OR p."description" ILIKE ${pattern}
        )`
      );
    }

    // ------------------------------------------------------------------------
    // GIN-Indexed JSONB Containment (@>) & Numeric Range Spec Filters
    // ------------------------------------------------------------------------

    if (filters.socket) {
      const json = JSON.stringify({ socket: filters.socket });
      conditions.push(Prisma.sql`p."specs" @> ${json}::jsonb`);
    }

    if (filters.supportedSockets) {
      const json = JSON.stringify({
        supportedSockets: [filters.supportedSockets],
      });
      conditions.push(Prisma.sql`p."specs" @> ${json}::jsonb`);
    }

    if (filters.memoryType) {
      const directJson = JSON.stringify({ memoryType: filters.memoryType });
      const arrayJson = JSON.stringify({
        supportedMemoryTypes: [filters.memoryType],
      });
      conditions.push(
        Prisma.sql`(p."specs" @> ${directJson}::jsonb OR p."specs" @> ${arrayJson}::jsonb)`
      );
    }

    if (filters.formFactor) {
      const directJson = JSON.stringify({ formFactor: filters.formFactor });
      const arrayJson = JSON.stringify({
        supportedFormFactors: [filters.formFactor],
      });
      conditions.push(
        Prisma.sql`(p."specs" @> ${directJson}::jsonb OR p."specs" @> ${arrayJson}::jsonb)`
      );
    }

    if (filters.storageType) {
      const json = JSON.stringify({ storageType: filters.storageType });
      conditions.push(Prisma.sql`p."specs" @> ${json}::jsonb`);
    }

    if (filters.chipsetBrand) {
      const json = JSON.stringify({ chipsetBrand: filters.chipsetBrand });
      conditions.push(Prisma.sql`p."specs" @> ${json}::jsonb`);
    }

    if (filters.coolerType) {
      const json = JSON.stringify({ coolerType: filters.coolerType });
      conditions.push(Prisma.sql`p."specs" @> ${json}::jsonb`);
    }

    if (filters.atx3Ready !== undefined) {
      const json = JSON.stringify({ atx3Ready: filters.atx3Ready });
      conditions.push(Prisma.sql`p."specs" @> ${json}::jsonb`);
    }

    if (filters.radiatorSizeMm !== undefined) {
      const directJson = JSON.stringify({
        radiatorSizeMm: filters.radiatorSizeMm,
      });
      const arrayJson = JSON.stringify({
        supportedRadiatorSizesMm: [filters.radiatorSizeMm],
      });
      conditions.push(
        Prisma.sql`(p."specs" @> ${directJson}::jsonb OR p."specs" @> ${arrayJson}::jsonb)`
      );
    }

    if (filters.minVramGb !== undefined) {
      conditions.push(
        Prisma.sql`(jsonb_typeof(p."specs"->'vramGb') = 'number' AND (p."specs"->>'vramGb')::numeric >= ${filters.minVramGb})`
      );
    }

    if (filters.minWattage !== undefined) {
      conditions.push(
        Prisma.sql`(jsonb_typeof(p."specs"->'wattage') = 'number' AND (p."specs"->>'wattage')::numeric >= ${filters.minWattage})`
      );
    }

    if (filters.maxLengthMm !== undefined) {
      conditions.push(
        Prisma.sql`(jsonb_typeof(p."specs"->'lengthMm') = 'number' AND (p."specs"->>'lengthMm')::numeric <= ${filters.maxLengthMm})`
      );
    }

    const whereSql =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    const orderBySql = buildOrderBySql(filters.sort);
    const offset = (filters.page - 1) * filters.limit;

    const [countRows, idRows] = await Promise.all([
      prisma.$queryRaw<Array<{ total: number }>>(Prisma.sql`
        SELECT COUNT(*)::int AS "total"
        FROM "Product" p
        ${whereSql}
      `),
      prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT p."id"
        FROM "Product" p
        ${whereSql}
        ORDER BY ${orderBySql}
        LIMIT ${filters.limit}
        OFFSET ${offset}
      `),
    ]);

    const total = countRows[0]?.total ?? 0;
    const orderedIds = idRows.map((row) => row.id);

    let items: ReturnType<typeof serializeProduct>[] = [];
    if (orderedIds.length > 0) {
      const products = await prisma.product.findMany({
        where: { id: { in: orderedIds } },
        include: {
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          },
          offers: productOffersInclude,
        },
      });

      const byId = new Map(products.map((p) => [p.id, p]));
      items = orderedIds
        .map((id) => byId.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map(serializeProduct);
    }

    return {
      items,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / filters.limit)),
      },
    };
  },

  async getFacets(category?: HardwareCategory) {
    const scopeWhere = category
      ? Prisma.sql`WHERE p."isActive" = TRUE AND p."category" = ${category}::"HardwareCategory"`
      : Prisma.sql`WHERE p."isActive" = TRUE`;

    const [categoryRows, brandRows, summaryRows, specRows] = await Promise.all([
      prisma.$queryRaw<Array<{ value: HardwareCategory; count: number }>>(
        Prisma.sql`
          SELECT p."category"::text AS "value", COUNT(*)::int AS "count"
          FROM "Product" p
          WHERE p."isActive" = TRUE
          GROUP BY p."category"
          ORDER BY p."category" ASC
        `
      ),
      prisma.$queryRaw<Array<{ value: string; count: number }>>(Prisma.sql`
        SELECT p."brand" AS "value", COUNT(*)::int AS "count"
        FROM "Product" p
        ${scopeWhere}
        GROUP BY p."brand"
        ORDER BY "count" DESC, p."brand" ASC
      `),
      prisma.$queryRaw<
        Array<{ min: number; max: number; inStockCount: number }>
      >(Prisma.sql`
        SELECT
          COALESCE(MIN(${effectivePriceSql}), 0)::float8 AS "min",
          COALESCE(MAX(${effectivePriceSql}), 0)::float8 AS "max",
          COUNT(*) FILTER (
            WHERE (
              CASE WHEN EXISTS (
                SELECT 1 FROM "MerchantOffer" mo
                JOIN "Merchant" m ON m."id" = mo."merchantId"
                WHERE mo."productId" = p."id" AND mo."isActive" = true AND m."isActive" = true
              ) THEN EXISTS (
                SELECT 1 FROM "MerchantOffer" mo
                JOIN "Merchant" m ON m."id" = mo."merchantId"
                WHERE mo."productId" = p."id" AND mo."isActive" = true AND m."isActive" = true
                  AND mo."stockStatus" IN ('IN_STOCK', 'LOW_STOCK')
              )
              ELSE p."stock" > 0
              END
            )
          )::int AS "inStockCount"
        FROM "Product" p
        ${scopeWhere}
      `),
      prisma.$queryRaw<Array<{ specs: Record<string, unknown> }>>(Prisma.sql`
        SELECT p."specs"
        FROM "Product" p
        ${scopeWhere}
      `),
    ]);

    const incrementBucket = (map: Map<string, number>, val: unknown) => {
      if (val === undefined || val === null || val === '') return;
      const key = String(val);
      map.set(key, (map.get(key) ?? 0) + 1);
    };

    const socketCounts = new Map<string, number>();
    const memoryTypeCounts = new Map<string, number>();
    const formFactorCounts = new Map<string, number>();
    const storageTypeCounts = new Map<string, number>();
    const chipsetBrandCounts = new Map<string, number>();
    const coolerTypeCounts = new Map<string, number>();
    const vramCounts = new Map<string, number>();
    const wattageCounts = new Map<string, number>();
    let atx3ReadyCount = 0;

    for (const row of specRows) {
      const s = row.specs ?? {};
      incrementBucket(socketCounts, s.socket);
      if (Array.isArray(s.supportedSockets)) {
        for (const sock of s.supportedSockets) {
          incrementBucket(socketCounts, sock);
        }
      }

      incrementBucket(memoryTypeCounts, s.memoryType);
      if (Array.isArray(s.supportedMemoryTypes)) {
        for (const mt of s.supportedMemoryTypes) {
          incrementBucket(memoryTypeCounts, mt);
        }
      }

      incrementBucket(formFactorCounts, s.formFactor);
      if (Array.isArray(s.supportedFormFactors)) {
        for (const ff of s.supportedFormFactors) {
          incrementBucket(formFactorCounts, ff);
        }
      }

      incrementBucket(storageTypeCounts, s.storageType);
      incrementBucket(chipsetBrandCounts, s.chipsetBrand);
      incrementBucket(coolerTypeCounts, s.coolerType);
      incrementBucket(vramCounts, s.vramGb);
      incrementBucket(wattageCounts, s.wattage);
      if (s.atx3Ready === true) {
        atx3ReadyCount += 1;
      }
    }

    const mapToFacetArray = (map: Map<string, number>, numeric = false) =>
      Array.from(map.entries())
        .map(([value, count]) => ({
          value: numeric ? Number(value) : value,
          count,
        }))
        .sort((a, b) =>
          numeric
            ? Number(a.value) - Number(b.value)
            : String(a.value).localeCompare(String(b.value))
        );

    const summary = summaryRows[0] ?? { min: 0, max: 0, inStockCount: 0 };

    return {
      categories: categoryRows,
      brands: brandRows,
      priceRange: {
        min: summary.min,
        max: summary.max,
      },
      inStockCount: summary.inStockCount,
      specs: {
        sockets: mapToFacetArray(socketCounts),
        memoryTypes: mapToFacetArray(memoryTypeCounts),
        formFactors: mapToFacetArray(formFactorCounts),
        storageTypes: mapToFacetArray(storageTypeCounts),
        chipsetBrands: mapToFacetArray(chipsetBrandCounts),
        coolerTypes: mapToFacetArray(coolerTypeCounts),
        vramGb: mapToFacetArray(vramCounts, true),
        wattages: mapToFacetArray(wattageCounts, true),
        atx3ReadyCount,
      },
    };
  },

  async getBySlug(
    slug: string,
    options?: { includeInactive?: boolean; reviewsPage?: number; reviewsLimit?: number }
  ) {
    const reviewsPage = options?.reviewsPage ?? 1;
    const reviewsLimit = options?.reviewsLimit ?? 10;

    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
        },
        offers: productOffersInclude,
        reviews: {
          orderBy: { createdAt: 'desc' },
          skip: (reviewsPage - 1) * reviewsLimit,
          take: reviewsLimit,
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    if (!product || (!product.isActive && !options?.includeInactive)) {
      throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
    }

    return {
      product: serializeProduct(product),
      reviews: product.reviews.map((rev) => ({
        id: rev.id,
        rating: rev.rating,
        title: rev.title,
        comment: rev.comment,
        isVerifiedPurchase: rev.isVerifiedPurchase,
        createdAt: rev.createdAt,
        user: rev.user,
      })),
    };
  },

  async createProduct(input: CreateProductInput) {
    const validatedSpecs = validateSpecsByCategory(input.category, input.specs);
    const slug = await resolveUniqueProductSlug(input.slug, input.name);
    const normalizedImages = normalizeImageInputs(input.images ?? []);

    const created = await prisma.product.create({
      data: {
        name: input.name,
        slug,
        sku: input.sku,
        brand: input.brand,
        category: input.category,
        description: input.description,
        price: new Prisma.Decimal(input.price.toFixed(2)),
        discountPrice:
          input.discountPrice != null
            ? new Prisma.Decimal(input.discountPrice.toFixed(2))
            : null,
        stock: input.stock,
        specs: validatedSpecs as Prisma.InputJsonValue,
        isFeatured: input.isFeatured ?? false,
        isActive: input.isActive ?? true,
        images: {
          create: normalizedImages,
        },
      },
      include: {
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
        },
      },
    });

    return serializeProduct(created);
  },

  async updateProduct(id: string, input: UpdateProductInput) {
    const existing = await prisma.product.findUnique({
      where: { id },
      include: { images: true },
    });

    if (!existing) {
      throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
    }

    const targetCategory = input.category ?? existing.category;
    const rawSpecs =
      input.specs ?? (existing.specs as Record<string, unknown>);
    const validatedSpecs = validateSpecsByCategory(targetCategory, rawSpecs);

    const finalPrice =
      input.price !== undefined ? input.price : Number(existing.price);
    const finalDiscountPrice =
      input.discountPrice !== undefined
        ? input.discountPrice
        : existing.discountPrice !== null
          ? Number(existing.discountPrice)
          : null;

    if (finalDiscountPrice !== null && finalDiscountPrice >= finalPrice) {
      throw new AppError(
        400,
        'discountPrice must be strictly lower than regular price',
        'INVALID_DISCOUNT_PRICE'
      );
    }

    const nextSlug =
      input.slug && input.slug !== existing.slug
        ? await resolveUniqueProductSlug(input.slug, input.name ?? existing.name, id)
        : existing.slug;

    let removedImages: ProductImage[] = [];
    if (input.images !== undefined) {
      const nextKeys = new Set(
        input.images
          .map((img) => img.storageKey)
          .filter((k): k is string => Boolean(k))
      );
      removedImages = existing.images.filter(
        (oldImg) => oldImg.storageKey && !nextKeys.has(oldImg.storageKey)
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (input.images !== undefined) {
        await tx.productImage.deleteMany({ where: { productId: id } });
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          slug: nextSlug,
          ...(input.sku !== undefined ? { sku: input.sku } : {}),
          ...(input.brand !== undefined ? { brand: input.brand } : {}),
          category: targetCategory,
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          price: new Prisma.Decimal(finalPrice.toFixed(2)),
          discountPrice:
            finalDiscountPrice !== null
              ? new Prisma.Decimal(finalDiscountPrice.toFixed(2))
              : null,
          ...(input.stock !== undefined ? { stock: input.stock } : {}),
          specs: validatedSpecs as Prisma.InputJsonValue,
          ...(input.isFeatured !== undefined
            ? { isFeatured: input.isFeatured }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.images !== undefined
            ? {
                images: {
                  create: normalizeImageInputs(input.images),
                },
              }
            : {}),
        },
        include: {
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          },
          offers: productOffersInclude,
        },
      });
    });

    // Clean up orphaned local/Supabase media files outside transaction
    for (const oldImg of removedImages) {
      await mediaStorageService.deleteMedia({
        storageProvider: oldImg.storageProvider,
        storageKey: oldImg.storageKey,
      });
    }

    return serializeProduct(updated);
  },

  async deleteProduct(id: string) {
    const existing = await prisma.product.findUnique({
      where: { id },
      include: {
        images: true,
        _count: {
          select: {
            orderItems: true,
            bundleItems: true,
            buildItems: true,
          },
        },
      },
    });

    if (!existing) {
      throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
    }

    const totalReferences =
      existing._count.orderItems +
      existing._count.bundleItems +
      existing._count.buildItems;

    if (totalReferences > 0) {
      await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });

      return {
        id,
        action: 'ARCHIVED' as const,
        isActive: false,
      };
    }

    await prisma.product.delete({ where: { id } });

    for (const img of existing.images) {
      await mediaStorageService.deleteMedia({
        storageProvider: img.storageProvider,
        storageKey: img.storageKey,
      });
    }

    return {
      id,
      action: 'DELETED' as const,
    };
  },
};
