import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import {
  type AnyBuildPart,
  type BuildItemInput,
  type CommunityBuildQuery,
  type HardwareCategory,
  type MediaAsset,
  type SaveCustomBuildInput,
  type UpdateCustomBuildInput,
  evaluateBuildCompatibility,
} from '@ibuildit/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error.middleware.js';
import {
  effectivePriceSql,
  productOffersInclude,
  serializeProduct,
} from '../products/products.service.js';
import { mediaStorageService } from '../uploads/uploads.service.js';

export const MAX_SHOWCASE_IMAGES_PER_BUILD = 3;

export interface UnavailableBuildPart {
  productId: string;
  name: string;
  slug: string;
  slotCategory: HardwareCategory;
  requestedQuantity: number;
  availableStock: number;
  reason: 'ARCHIVED' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK';
}

function slugifyBuildName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'custom-build'}-${suffix}`;
}

function consolidateBuildItems(items: BuildItemInput[]): BuildItemInput[] {
  const merged = new Map<string, BuildItemInput>();
  for (const item of items) {
    const key = `${item.slotCategory}:${item.productId}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      merged.set(key, { ...item });
    }
  }
  return Array.from(merged.values());
}

function parseShowcaseImages(raw: unknown): MediaAsset[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> =>
      Boolean(entry && typeof entry === 'object' && typeof (entry as { url?: unknown }).url === 'string')
    )
    .map((entry) => ({
      url: String(entry.url),
      storageProvider:
        entry.storageProvider === 'LOCAL' ||
        entry.storageProvider === 'SUPABASE' ||
        entry.storageProvider === 'EXTERNAL_URL'
          ? entry.storageProvider
          : 'EXTERNAL_URL',
      storageKey:
        typeof entry.storageKey === 'string' ? entry.storageKey : null,
      altText: typeof entry.altText === 'string' ? entry.altText : null,
    }));
}

async function evaluateItemsAgainstCatalog(
  rawItems: BuildItemInput[],
  options?: { requireActive?: boolean }
) {
  const items = consolidateBuildItems(rawItems);
  const uniqueProductIds = Array.from(new Set(items.map((i) => i.productId)));

  const products = await prisma.product.findMany({
    where: { id: { in: uniqueProductIds } },
    include: {
      images: {
        orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
      },
      offers: productOffersInclude,
    },
  });

  const productById = new Map(products.map((p) => [p.id, p]));

  const buildParts: AnyBuildPart[] = [];
  const unavailableParts: UnavailableBuildPart[] = [];
  let totalPriceCents = 0;

  for (const item of items) {
    const product = productById.get(item.productId);
    if (!product) {
      throw new AppError(
        400,
        `Product "${item.productId}" was not found`,
        'PRODUCT_NOT_FOUND'
      );
    }

    if (product.category !== item.slotCategory) {
      throw new AppError(
        400,
        `Product "${product.name}" (${product.category}) cannot be placed in slot ${item.slotCategory}`,
        'SLOT_CATEGORY_MISMATCH'
      );
    }

    if (options?.requireActive && !product.isActive) {
      throw new AppError(
        400,
        `Product "${product.name}" is archived and cannot be added to a new build`,
        'PRODUCT_ARCHIVED'
      );
    }

    if (!product.isActive) {
      unavailableParts.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        slotCategory: item.slotCategory,
        requestedQuantity: item.quantity,
        availableStock: 0,
        reason: 'ARCHIVED',
      });
    } else if (product.stock === 0) {
      unavailableParts.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        slotCategory: item.slotCategory,
        requestedQuantity: item.quantity,
        availableStock: 0,
        reason: 'OUT_OF_STOCK',
      });
    } else if (product.stock < item.quantity) {
      unavailableParts.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        slotCategory: item.slotCategory,
        requestedQuantity: item.quantity,
        availableStock: product.stock,
        reason: 'INSUFFICIENT_STOCK',
      });
    }

    const effectiveUnitCents = Math.round(
      serializeProduct(product).effectivePrice * 100
    );
    totalPriceCents += effectiveUnitCents * item.quantity;

    buildParts.push({
      id: product.id,
      name: product.name,
      category: product.category,
      specs: product.specs as never,
      quantity: item.quantity,
    });
  }

  const compatibility = evaluateBuildCompatibility(buildParts);
  const totalPrice = totalPriceCents / 100;

  return {
    items,
    productById,
    compatibility,
    totalPrice,
    unavailableParts,
  };
}

const buildInclude = {
  user: {
    select: {
      id: true,
      name: true,
      avatarUrl: true,
    },
  },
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
} satisfies Prisma.CustomBuildInclude;

type LoadedCustomBuild = Prisma.CustomBuildGetPayload<{
  include: typeof buildInclude;
}>;

async function fetchViewerLikedBuildIds(
  buildIds: string[],
  viewerUserId?: string
): Promise<Set<string>> {
  if (!viewerUserId || buildIds.length === 0) {
    return new Set();
  }
  const rows = await prisma.buildLike.findMany({
    where: {
      userId: viewerUserId,
      buildId: { in: buildIds },
    },
    select: { buildId: true },
  });
  return new Set(rows.map((r) => r.buildId));
}

function serializeCustomBuild(
  build: LoadedCustomBuild,
  viewerLikedIds?: Set<string>
) {
  const buildParts: AnyBuildPart[] = [];
  const unavailableParts: UnavailableBuildPart[] = [];
  let liveTotalCents = 0;

  const serializedItems = build.items.map((item) => {
    const serializedProd = serializeProduct(item.product);
    liveTotalCents += Math.round(serializedProd.effectivePrice * 100) * item.quantity;

    if (!item.product.isActive) {
      unavailableParts.push({
        productId: item.product.id,
        name: item.product.name,
        slug: item.product.slug,
        slotCategory: item.slotCategory,
        requestedQuantity: item.quantity,
        availableStock: 0,
        reason: 'ARCHIVED',
      });
    } else if (item.product.stock === 0) {
      unavailableParts.push({
        productId: item.product.id,
        name: item.product.name,
        slug: item.product.slug,
        slotCategory: item.slotCategory,
        requestedQuantity: item.quantity,
        availableStock: 0,
        reason: 'OUT_OF_STOCK',
      });
    } else if (item.product.stock < item.quantity) {
      unavailableParts.push({
        productId: item.product.id,
        name: item.product.name,
        slug: item.product.slug,
        slotCategory: item.slotCategory,
        requestedQuantity: item.quantity,
        availableStock: item.product.stock,
        reason: 'INSUFFICIENT_STOCK',
      });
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

  const compatibility = evaluateBuildCompatibility(buildParts);

  return {
    id: build.id,
    slug: build.slug,
    name: build.name,
    description: build.description,
    userId: build.userId,
    user: build.user,
    isGuestBuild: build.userId === null,
    isPublic: build.isPublic,
    savedTotalPrice: Number(build.totalPrice),
    liveTotalPrice: liveTotalCents / 100,
    estimatedWattage: compatibility.wattageBreakdown.estimatedTotalWatts,
    isCompatible: compatibility.isCompatible,
    compatibility,
    unavailableParts,
    hasUnavailableParts: unavailableParts.length > 0,
    showcaseImages: parseShowcaseImages(build.showcaseImages),
    likesCount: build.likesCount,
    viewerHasLiked: viewerLikedIds ? viewerLikedIds.has(build.id) : false,
    items: serializedItems,
    createdAt: build.createdAt,
    updatedAt: build.updatedAt,
  };
}

export const builderService = {
  async validateBuild(items: BuildItemInput[]) {
    const evaluated = await evaluateItemsAgainstCatalog(items);
    return {
      isCompatible: evaluated.compatibility.isCompatible,
      issues: evaluated.compatibility.issues,
      errors: evaluated.compatibility.errors,
      warnings: evaluated.compatibility.warnings,
      wattageBreakdown: evaluated.compatibility.wattageBreakdown,
      totalPrice: evaluated.totalPrice,
      unavailableParts: evaluated.unavailableParts,
    };
  },

  async createBuild(input: SaveCustomBuildInput, userId?: string) {
    const evaluated = await evaluateItemsAgainstCatalog(input.items, {
      requireActive: true,
    });

    const slug = slugifyBuildName(input.name);
    // Guest builds (userId = null) strictly enforce isPublic = false
    const isPublic = userId ? (input.isPublic ?? false) : false;

    const created = await prisma.customBuild.create({
      data: {
        userId: userId ?? null,
        name: input.name,
        slug,
        description: input.description ?? null,
        totalPrice: new Prisma.Decimal(evaluated.totalPrice.toFixed(2)),
        estimatedWattage:
          evaluated.compatibility.wattageBreakdown.estimatedTotalWatts,
        isCompatible: evaluated.compatibility.isCompatible,
        isPublic,
        items: {
          create: evaluated.items.map((item) => ({
            productId: item.productId,
            slotCategory: item.slotCategory,
            quantity: item.quantity,
          })),
        },
      },
      include: buildInclude,
    });

    return serializeCustomBuild(created);
  },

  async listUserBuilds(userId: string) {
    const builds = await prisma.customBuild.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: buildInclude,
    });
    const likedIds = await fetchViewerLikedBuildIds(
      builds.map((b) => b.id),
      userId
    );
    return builds.map((b) => serializeCustomBuild(b, likedIds));
  },

  async listCommunityBuilds(
    query: CommunityBuildQuery,
    viewerUserId?: string
  ) {
    // Price sort and filters use the live total shown on each card, not the
    // total saved when the build was created.
    const liveTotalSql = Prisma.sql`COALESCE((
      SELECT SUM(${effectivePriceSql} * bi."quantity")
      FROM "BuildItem" bi
      JOIN "Product" p ON p."id" = bi."productId"
      WHERE bi."buildId" = b."id"
    ), 0)`;

    const conditions: Prisma.Sql[] = [
      Prisma.sql`b."isPublic" = TRUE`,
      Prisma.sql`b."userId" IS NOT NULL`,
    ];

    if (query.q) {
      const pattern = `%${query.q.trim()}%`;
      conditions.push(Prisma.sql`(
        b."name" ILIKE ${pattern}
        OR b."description" ILIKE ${pattern}
        OR EXISTS (
          SELECT 1 FROM "User" u
          WHERE u."id" = b."userId" AND u."name" ILIKE ${pattern}
        )
        OR EXISTS (
          SELECT 1
          FROM "BuildItem" bi
          JOIN "Product" p ON p."id" = bi."productId"
          WHERE bi."buildId" = b."id"
            AND (p."name" ILIKE ${pattern} OR p."brand" ILIKE ${pattern})
        )
      )`);
    }

    if (query.minPrice !== undefined) {
      conditions.push(Prisma.sql`${liveTotalSql} >= ${query.minPrice}`);
    }
    if (query.maxPrice !== undefined) {
      conditions.push(Prisma.sql`${liveTotalSql} <= ${query.maxPrice}`);
    }

    let orderBySql: Prisma.Sql;
    switch (query.sort) {
      case 'newest':
        orderBySql = Prisma.sql`b."createdAt" DESC, b."id" DESC`;
        break;
      case 'price_asc':
        orderBySql = Prisma.sql`${liveTotalSql} ASC, b."likesCount" DESC, b."id" ASC`;
        break;
      case 'price_desc':
        orderBySql = Prisma.sql`${liveTotalSql} DESC, b."likesCount" DESC, b."id" DESC`;
        break;
      case 'popular':
      default:
        orderBySql = Prisma.sql`b."likesCount" DESC, b."createdAt" DESC, b."id" DESC`;
        break;
    }

    const whereSql = Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;
    const offset = (query.page - 1) * query.limit;
    const [countRows, idRows] = await Promise.all([
      prisma.$queryRaw<Array<{ total: number }>>(Prisma.sql`
        SELECT COUNT(*)::int AS "total"
        FROM "CustomBuild" b
        ${whereSql}
      `),
      prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT b."id"
        FROM "CustomBuild" b
        ${whereSql}
        ORDER BY ${orderBySql}
        LIMIT ${query.limit}
        OFFSET ${offset}
      `),
    ]);

    const total = countRows[0]?.total ?? 0;
    const orderedIds = idRows.map((row) => row.id);
    const loadedBuilds = await prisma.customBuild.findMany({
      where: { id: { in: orderedIds } },
      include: buildInclude,
    });
    const buildById = new Map(loadedBuilds.map((b) => [b.id, b]));
    const builds = orderedIds
      .map((id) => buildById.get(id))
      .filter((b): b is LoadedCustomBuild => Boolean(b));

    const likedIds = await fetchViewerLikedBuildIds(
      builds.map((b) => b.id),
      viewerUserId
    );

    return {
      items: builds.map((b) => serializeCustomBuild(b, likedIds)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async getBuildBySlug(slug: string, viewerUserId?: string) {
    const build = await prisma.customBuild.findUnique({
      where: { slug },
      include: buildInclude,
    });

    if (!build) {
      throw new AppError(404, 'Custom build not found', 'BUILD_NOT_FOUND');
    }

    const likedIds = await fetchViewerLikedBuildIds([build.id], viewerUserId);
    return serializeCustomBuild(build, likedIds);
  },

  async toggleBuildLike(buildId: string, userId: string) {
    const existingBuild = await prisma.customBuild.findUnique({
      where: { id: buildId },
      select: { id: true, isPublic: true, userId: true },
    });

    if (!existingBuild) {
      throw new AppError(404, 'Custom build not found', 'BUILD_NOT_FOUND');
    }

    if (!existingBuild.isPublic && existingBuild.userId !== userId) {
      throw new AppError(
        403,
        'Only public community builds can be upvoted',
        'BUILD_NOT_PUBLIC'
      );
    }

    return prisma.$transaction(async (tx) => {
      const existingLike = await tx.buildLike.findUnique({
        where: {
          buildId_userId: { buildId, userId },
        },
        select: { id: true },
      });

      let liked: boolean;
      if (existingLike) {
        await tx.buildLike.delete({ where: { id: existingLike.id } });
        liked = false;
      } else {
        await tx.buildLike.create({
          data: { buildId, userId },
        });
        liked = true;
      }

      const likesCount = await tx.buildLike.count({ where: { buildId } });
      await tx.customBuild.update({
        where: { id: buildId },
        data: { likesCount },
      });

      return { buildId, liked, likesCount };
    });
  },

  async uploadShowcaseImage(
    buildId: string,
    actor: { userId: string; isAdmin: boolean },
    file: { buffer: Buffer; mimeType: string; altText?: string }
  ) {
    const existing = await prisma.customBuild.findUnique({
      where: { id: buildId },
    });

    if (!existing) {
      throw new AppError(404, 'Custom build not found', 'BUILD_NOT_FOUND');
    }

    const isOwner =
      existing.userId !== null && existing.userId === actor.userId;
    if (!isOwner && !actor.isAdmin) {
      throw new AppError(
        403,
        'You do not have permission to upload photos to this build',
        'FORBIDDEN'
      );
    }

    const currentImages = parseShowcaseImages(existing.showcaseImages);
    if (currentImages.length >= MAX_SHOWCASE_IMAGES_PER_BUILD) {
      throw new AppError(
        400,
        `Each build supports at most ${MAX_SHOWCASE_IMAGES_PER_BUILD} showcase photos. Remove an existing photo before uploading another.`,
        'MAX_BUILD_IMAGES_REACHED'
      );
    }

    const uploaded = await mediaStorageService.uploadImage({
      buffer: file.buffer,
      mimeType: file.mimeType,
      folder: 'builds',
      subFolder: buildId,
    });

    const nextImages: MediaAsset[] = [
      ...currentImages,
      {
        url: uploaded.url,
        storageProvider: uploaded.storageProvider,
        storageKey: uploaded.storageKey,
        altText: file.altText?.trim() || `${existing.name} showcase photo`,
      },
    ];

    const updated = await prisma.customBuild.update({
      where: { id: buildId },
      data: {
        showcaseImages: nextImages as unknown as Prisma.InputJsonValue,
      },
      include: buildInclude,
    });

    const likedIds = await fetchViewerLikedBuildIds([buildId], actor.userId);
    return serializeCustomBuild(updated, likedIds);
  },

  async updateBuild(
    buildId: string,
    userId: string,
    input: UpdateCustomBuildInput
  ) {
    const existing = await prisma.customBuild.findUnique({
      where: { id: buildId },
    });

    if (!existing) {
      throw new AppError(404, 'Custom build not found', 'BUILD_NOT_FOUND');
    }

    // Guest builds (userId === null) are immutable read-only snapshots
    if (existing.userId === null || existing.userId !== userId) {
      throw new AppError(
        403,
        'You do not have permission to edit this build',
        'FORBIDDEN'
      );
    }

    const previousImages = parseShowcaseImages(existing.showcaseImages);

    let sanitizedShowcaseImages: MediaAsset[] | undefined;
    if (input.showcaseImages !== undefined) {
      const existingByIdentity = new Map<string, MediaAsset>();
      for (const prev of previousImages) {
        const identity = `${prev.storageProvider}:${prev.storageKey ?? prev.url}`;
        existingByIdentity.set(identity, prev);
      }

      sanitizedShowcaseImages = input.showcaseImages.map((incoming) => {
        const identity = `${incoming.storageProvider}:${incoming.storageKey ?? incoming.url}`;
        const matched = existingByIdentity.get(identity);
        if (!matched) {
          throw new AppError(
            400,
            'Showcase images can only retain or reorder photos already uploaded to this build',
            'INVALID_SHOWCASE_IMAGES'
          );
        }
        return {
          url: matched.url,
          storageProvider: matched.storageProvider,
          storageKey: matched.storageKey,
          altText:
            incoming.altText !== undefined
              ? incoming.altText
              : matched.altText,
        };
      });
    }

    const evaluated = input.items
      ? await evaluateItemsAgainstCatalog(input.items, { requireActive: true })
      : null;

    const updated = await prisma.$transaction(async (tx) => {
      if (evaluated) {
        await tx.buildItem.deleteMany({ where: { buildId } });
      }

      return tx.customBuild.update({
        where: { id: buildId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
          ...(sanitizedShowcaseImages !== undefined
            ? {
                showcaseImages:
                  sanitizedShowcaseImages as unknown as Prisma.InputJsonValue,
              }
            : {}),
          ...(evaluated
            ? {
                totalPrice: new Prisma.Decimal(evaluated.totalPrice.toFixed(2)),
                estimatedWattage:
                  evaluated.compatibility.wattageBreakdown.estimatedTotalWatts,
                isCompatible: evaluated.compatibility.isCompatible,
                items: {
                  create: evaluated.items.map((item) => ({
                    productId: item.productId,
                    slotCategory: item.slotCategory,
                    quantity: item.quantity,
                  })),
                },
              }
            : {}),
        },
        include: buildInclude,
      });
    });

    // Clean up any removed uploaded showcase files
    if (sanitizedShowcaseImages !== undefined) {
      const keptKeys = new Set(
        sanitizedShowcaseImages
          .map((img) => img.storageKey)
          .filter((k): k is string => Boolean(k))
      );
      for (const prev of previousImages) {
        if (prev.storageKey && !keptKeys.has(prev.storageKey)) {
          await mediaStorageService.deleteMedia({
            storageProvider: prev.storageProvider,
            storageKey: prev.storageKey,
            allowedPrefix: `builds/${buildId}/`,
          });
        }
      }
    }

    const likedIds = await fetchViewerLikedBuildIds([buildId], userId);
    return serializeCustomBuild(updated, likedIds);
  },

  async deleteBuild(
    buildId: string,
    requester: { userId: string; isAdmin: boolean }
  ) {
    const existing = await prisma.customBuild.findUnique({
      where: { id: buildId },
    });

    if (!existing) {
      throw new AppError(404, 'Custom build not found', 'BUILD_NOT_FOUND');
    }

    const isOwner =
      existing.userId !== null && existing.userId === requester.userId;
    if (!isOwner && !requester.isAdmin) {
      throw new AppError(
        403,
        'You do not have permission to delete this build',
        'FORBIDDEN'
      );
    }

    await prisma.customBuild.delete({ where: { id: buildId } });

    const showcaseImages = parseShowcaseImages(existing.showcaseImages);
    for (const img of showcaseImages) {
      if (img.storageKey) {
        await mediaStorageService.deleteMedia({
          storageProvider: img.storageProvider,
          storageKey: img.storageKey,
          allowedPrefix: `builds/${buildId}/`,
        });
      }
    }

    return { id: buildId, deleted: true };
  },
};
