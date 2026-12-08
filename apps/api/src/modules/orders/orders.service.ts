import crypto from 'node:crypto';
import { Prisma, type OrderStatus } from '@prisma/client';
import type {
  CartBundleItemInput,
  CartProductItemInput,
  CreateCodOrderInput,
  OrderQuoteInput,
} from '@ibuildit/shared';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error.middleware.js';
import { serializeProduct } from '../products/products.service.js';

const ORDER_NUMBER_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 6) {
    throw new AppError(400, 'Invalid phone number', 'INVALID_PHONE');
  }
  return hasPlus ? `+${digits}` : digits;
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateRandomOrderNumber(): string {
  const year = new Date().getUTCFullYear();
  let code = '';
  for (let i = 0; i < 6; i++) {
    const idx = crypto.randomInt(0, ORDER_NUMBER_ALPHABET.length);
    code += ORDER_NUMBER_ALPHABET[idx]!;
  }
  return `IBI-${year}-${code}`;
}

export interface OrderQuoteIssue {
  type:
    | 'PRODUCT_NOT_FOUND'
    | 'PRODUCT_INACTIVE'
    | 'BUNDLE_NOT_FOUND'
    | 'BUNDLE_INACTIVE'
    | 'INSUFFICIENT_STOCK';
  productId?: string;
  bundleId?: string;
  name?: string;
  requestedQuantity?: number;
  availableStock?: number;
  message: string;
}

interface OrderItemDraft {
  productId: string;
  productNameSnap: string;
  productSkuSnap: string;
  unitPriceCents: number;
  quantity: number;
  sourceLabel: string | null;
}

export const orderInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  items: {
    include: {
      product: {
        select: {
          id: true,
          slug: true,
          category: true,
          images: {
            orderBy: [
              { isPrimary: 'desc' as const },
              { sortOrder: 'asc' as const },
            ],
            take: 1,
          },
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

export type LoadedOrder = Prisma.OrderGetPayload<{
  include: typeof orderInclude;
}>;

export function serializeOrder(
  order: LoadedOrder,
  options?: { includeGuestToken?: boolean; includeAdminFields?: boolean }
) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    user: order.user,
    isGuestOrder: order.userId === null,
    guestEmail: order.guestEmail,
    ...(options?.includeGuestToken
      ? { guestLookupToken: order.guestLookupToken }
      : {}),
    status: order.status,
    paymentMethod: order.paymentMethod,
    recipientName: order.recipientName,
    phone: order.phone,
    city: order.city,
    streetAddress: order.streetAddress,
    postalCode: order.postalCode,
    deliveryNotes: order.deliveryNotes,
    ...(options?.includeAdminFields
      ? { adminNotes: order.adminNotes, ipAddress: order.ipAddress }
      : {}),
    subtotal: Number(order.subtotal),
    shippingFee: Number(order.shippingFee),
    discountAmount: Number(order.discountAmount),
    totalAmount: Number(order.totalAmount),
    expiresAt: order.expiresAt,
    confirmedAt: order.confirmedAt,
    shippedAt: order.shippedAt,
    deliveredAt: order.deliveredAt,
    cancelledAt: order.cancelledAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productNameSnap,
      productSku: item.productSkuSnap,
      unitPrice: Number(item.unitPrice),
      lineTotal: Math.round(Number(item.unitPrice) * 100 * item.quantity) / 100,
      quantity: item.quantity,
      sourceLabel: item.sourceLabel,
      productSlug: item.product?.slug ?? null,
      category: item.product?.category ?? null,
      primaryImageUrl: item.product?.images[0]?.url ?? null,
    })),
  };
}

function consolidateProductLines(
  items: CartProductItemInput[]
): CartProductItemInput[] {
  const merged = new Map<string, CartProductItemInput>();
  for (const item of items) {
    const label = item.sourceLabel?.trim() || undefined;
    const key = `${item.productId}::${label ?? ''}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      merged.set(key, {
        productId: item.productId,
        quantity: item.quantity,
        sourceLabel: label,
      });
    }
  }
  return Array.from(merged.values());
}

function consolidateBundleLines(
  bundles: CartBundleItemInput[]
): CartBundleItemInput[] {
  const merged = new Map<string, CartBundleItemInput>();
  for (const b of bundles) {
    const existing = merged.get(b.bundleId);
    if (existing) {
      existing.quantity += b.quantity;
    } else {
      merged.set(b.bundleId, { ...b });
    }
  }
  return Array.from(merged.values());
}

async function computeInternalQuote(input: OrderQuoteInput) {
  const itemLines = consolidateProductLines(input.items ?? []);
  const bundleLines = consolidateBundleLines(input.bundles ?? []);

  const uniqueBundleIds = bundleLines.map((b) => b.bundleId);
  const loadedBundles =
    uniqueBundleIds.length > 0
      ? await prisma.prebuiltBundle.findMany({
          where: { id: { in: uniqueBundleIds } },
          include: {
            items: {
              include: {
                product: {
                  include: {
                    images: {
                      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
                    },
                  },
                },
              },
            },
          },
        })
      : [];

  const bundleById = new Map(loadedBundles.map((b) => [b.id, b]));

  const standaloneProductIds = Array.from(
    new Set(itemLines.map((i) => i.productId))
  );
  const loadedProducts =
    standaloneProductIds.length > 0
      ? await prisma.product.findMany({
          where: { id: { in: standaloneProductIds } },
          include: {
            images: {
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            },
          },
        })
      : [];

  const productById = new Map(loadedProducts.map((p) => [p.id, p]));
  for (const b of loadedBundles) {
    for (const bi of b.items) {
      productById.set(bi.product.id, bi.product);
    }
  }

  const issues: OrderQuoteIssue[] = [];
  const requiredByProductId = new Map<
    string,
    { id: string; name: string; stock: number; isActive: boolean; requiredQty: number }
  >();
  const orderItemDrafts: OrderItemDraft[] = [];

  const addRequiredProduct = (
    prod: { id: string; name: string; stock: number; isActive: boolean },
    qty: number
  ) => {
    const curr = requiredByProductId.get(prod.id);
    if (curr) {
      curr.requiredQty += qty;
    } else {
      requiredByProductId.set(prod.id, {
        id: prod.id,
        name: prod.name,
        stock: prod.stock,
        isActive: prod.isActive,
        requiredQty: qty,
      });
    }
  };

  let subtotalCents = 0;
  let discountAmountCents = 0;

  const quotedItems: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    sourceLabel: string | null;
    product: ReturnType<typeof serializeProduct>;
  }> = [];

  for (const line of itemLines) {
    const product = productById.get(line.productId);
    if (!product) {
      issues.push({
        type: 'PRODUCT_NOT_FOUND',
        productId: line.productId,
        message: `Product "${line.productId}" was not found`,
      });
      continue;
    }

    if (!product.isActive) {
      issues.push({
        type: 'PRODUCT_INACTIVE',
        productId: product.id,
        name: product.name,
        message: `Product "${product.name}" is no longer available`,
      });
      continue;
    }

    const serialized = serializeProduct(product);
    const unitPriceCents = Math.round(serialized.effectivePrice * 100);
    const lineTotalCents = unitPriceCents * line.quantity;
    subtotalCents += lineTotalCents;

    addRequiredProduct(product, line.quantity);

    const sourceLabel = line.sourceLabel ?? null;
    orderItemDrafts.push({
      productId: product.id,
      productNameSnap: product.name,
      productSkuSnap: product.sku,
      unitPriceCents,
      quantity: line.quantity,
      sourceLabel,
    });

    quotedItems.push({
      productId: product.id,
      quantity: line.quantity,
      unitPrice: unitPriceCents / 100,
      lineTotal: lineTotalCents / 100,
      sourceLabel,
      product: serialized,
    });
  }

  const quotedBundles: Array<{
    bundleId: string;
    name: string;
    slug: string;
    coverImageUrl: string;
    quantity: number;
    unitBundlePrice: number;
    unitPartsSum: number;
    unitSavings: number;
    lineTotal: number;
  }> = [];

  for (const bLine of bundleLines) {
    const bundle = bundleById.get(bLine.bundleId);
    if (!bundle) {
      issues.push({
        type: 'BUNDLE_NOT_FOUND',
        bundleId: bLine.bundleId,
        message: `Pre-built bundle "${bLine.bundleId}" was not found`,
      });
      continue;
    }

    if (!bundle.isActive) {
      issues.push({
        type: 'BUNDLE_INACTIVE',
        bundleId: bundle.id,
        name: bundle.name,
        message: `Pre-built bundle "${bundle.name}" is no longer active`,
      });
      continue;
    }

    let singleBundlePartsCents = 0;
    let bundleHasInactivePart = false;

    for (const bi of bundle.items) {
      if (!bi.product.isActive) {
        bundleHasInactivePart = true;
        issues.push({
          type: 'PRODUCT_INACTIVE',
          productId: bi.product.id,
          bundleId: bundle.id,
          name: bi.product.name,
          message: `Bundle "${bundle.name}" contains archived component "${bi.product.name}"`,
        });
        continue;
      }

      const unitPriceCents = Math.round(
        Number(bi.product.discountPrice ?? bi.product.price) * 100
      );
      singleBundlePartsCents += unitPriceCents * bi.quantity;

      const totalPartQty = bi.quantity * bLine.quantity;
      addRequiredProduct(bi.product, totalPartQty);

      orderItemDrafts.push({
        productId: bi.product.id,
        productNameSnap: bi.product.name,
        productSkuSnap: bi.product.sku,
        unitPriceCents,
        quantity: totalPartQty,
        sourceLabel: `Bundle: ${bundle.name}`,
      });
    }

    if (bundleHasInactivePart) continue;

    const unitBundlePriceCents = Math.round(Number(bundle.bundlePrice) * 100);
    const unitSavingsCents = Math.max(
      0,
      singleBundlePartsCents - unitBundlePriceCents
    );

    subtotalCents += singleBundlePartsCents * bLine.quantity;
    discountAmountCents += unitSavingsCents * bLine.quantity;

    const effectiveUnitBundleCents = singleBundlePartsCents - unitSavingsCents;

    quotedBundles.push({
      bundleId: bundle.id,
      name: bundle.name,
      slug: bundle.slug,
      coverImageUrl: bundle.coverImageUrl,
      quantity: bLine.quantity,
      unitBundlePrice: effectiveUnitBundleCents / 100,
      unitPartsSum: singleBundlePartsCents / 100,
      unitSavings: unitSavingsCents / 100,
      lineTotal: (effectiveUnitBundleCents * bLine.quantity) / 100,
    });
  }

  // Verify aggregated stock across standalone items + bundles
  for (const entry of requiredByProductId.values()) {
    if (entry.isActive && entry.requiredQty > entry.stock) {
      issues.push({
        type: 'INSUFFICIENT_STOCK',
        productId: entry.id,
        name: entry.name,
        requestedQuantity: entry.requiredQty,
        availableStock: entry.stock,
        message:
          entry.stock === 0
            ? `"${entry.name}" is currently out of stock`
            : `Only ${entry.stock} unit(s) of "${entry.name}" available in stock (requested ${entry.requiredQty})`,
      });
    }
  }

  const netMerchandiseCents = Math.max(0, subtotalCents - discountAmountCents);
  const defaultShippingCents = Math.round(env.DEFAULT_SHIPPING_FEE * 100);
  const freeShippingThresholdCents = Math.round(
    env.FREE_SHIPPING_THRESHOLD * 100
  );

  const shippingFeeCents =
    netMerchandiseCents > 0
      ? netMerchandiseCents >= freeShippingThresholdCents
        ? 0
        : defaultShippingCents
      : 0;

  const totalAmountCents = netMerchandiseCents + shippingFeeCents;
  const amountUntilFreeShippingCents = Math.max(
    0,
    freeShippingThresholdCents - netMerchandiseCents
  );

  const publicQuote = {
    isValidForCheckout: issues.length === 0 && orderItemDrafts.length > 0,
    issues,
    items: quotedItems,
    bundles: quotedBundles,
    pricing: {
      subtotal: subtotalCents / 100,
      discountAmount: discountAmountCents / 100,
      netMerchandiseTotal: netMerchandiseCents / 100,
      shippingFee: shippingFeeCents / 100,
      freeShippingThreshold: freeShippingThresholdCents / 100,
      amountUntilFreeShipping: amountUntilFreeShippingCents / 100,
      totalAmount: totalAmountCents / 100,
    },
  };

  return {
    publicQuote,
    issues,
    isValidForCheckout: publicQuote.isValidForCheckout,
    requiredByProductId,
    orderItemDrafts,
    subtotalCents,
    discountAmountCents,
    shippingFeeCents,
    totalAmountCents,
  };
}

/**
 * Atomically cancels an order (if currently in `allowedFromStatuses`) and restores
 * `Product.stock` for every `OrderItem` in sorted `productId` order to prevent deadlocks
 * and double-restoration races.
 */
export async function cancelOrderAndRestoreStock(params: {
  orderId: string;
  allowedFromStatuses: OrderStatus[];
  adminNotes?: string;
}): Promise<LoadedOrder | null> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { items: true },
    });

    if (!existing) {
      throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    const claimed = await tx.order.updateMany({
      where: {
        id: params.orderId,
        status: { in: params.allowedFromStatuses },
      },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        expiresAt: null,
        ...(params.adminNotes !== undefined
          ? { adminNotes: params.adminNotes }
          : {}),
      },
    });

    if (claimed.count === 0) {
      return null;
    }

    // Aggregate quantities per productId and restore stock in deterministic order
    const qtyByProduct = new Map<string, number>();
    for (const item of existing.items) {
      qtyByProduct.set(
        item.productId,
        (qtyByProduct.get(item.productId) ?? 0) + item.quantity
      );
    }

    const sortedProductIds = Array.from(qtyByProduct.keys()).sort();
    for (const productId of sortedProductIds) {
      const qtyToRestore = qtyByProduct.get(productId)!;
      await tx.product.update({
        where: { id: productId },
        data: { stock: { increment: qtyToRestore } },
      });
    }

    return tx.order.findUniqueOrThrow({
      where: { id: params.orderId },
      include: orderInclude,
    });
  });
}

export const ordersService = {
  async quoteOrder(input: OrderQuoteInput) {
    const internal = await computeInternalQuote(input);
    return internal.publicQuote;
  },

  async createCodOrder(
    input: CreateCodOrderInput,
    context: { userId?: string; ipAddress?: string }
  ) {
    const normalizedPhone = normalizePhone(input.shipping.phone);
    const clientIp = context.ipAddress?.trim() || null;

    // Anti-abuse check: Cap active PENDING orders per normalized phone or IP
    const orConditions: Prisma.OrderWhereInput[] = [{ phone: normalizedPhone }];
    if (clientIp) {
      orConditions.push({ ipAddress: clientIp });
    }

    const activePendingCount = await prisma.order.count({
      where: {
        status: 'PENDING',
        OR: orConditions,
      },
    });

    if (activePendingCount >= env.COD_MAX_PENDING_PER_PHONE_OR_IP) {
      throw new AppError(
        429,
        `You already have ${activePendingCount} unconfirmed pending Cash on Delivery orders (limit: ${env.COD_MAX_PENDING_PER_PHONE_OR_IP}). Please wait for confirmation or cancel an existing pending order.`,
        'COD_PENDING_LIMIT_REACHED'
      );
    }

    const internal = await computeInternalQuote({
      items: input.items,
      bundles: input.bundles,
    });

    if (!internal.isValidForCheckout) {
      const firstIssue = internal.issues[0];
      throw new AppError(
        409,
        firstIssue?.message ?? 'Cart contains unavailable or out-of-stock items',
        firstIssue?.type ?? 'CART_INVALID',
        { quote: internal.publicQuote }
      );
    }

    // Price-Drift Guard: Ensure live DB total matches what customer saw on checkout
    if (input.expectedTotalAmount !== undefined) {
      const expectedCents = Math.round(input.expectedTotalAmount * 100);
      if (Math.abs(internal.totalAmountCents - expectedCents) > 1) {
        throw new AppError(
          409,
          'Order total changed due to updated part pricing or shipping. Please review the refreshed quote.',
          'PRICE_DRIFT',
          { quote: internal.publicQuote }
        );
      }
    }

    const guestLookupToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(
      Date.now() + env.COD_PENDING_EXPIRY_HOURS * 60 * 60 * 1000
    );
    const guestEmail = input.shipping.guestEmail?.trim() || null;

    // Sort productIds alphabetically so concurrent checkouts acquire row locks in identical order
    const sortedProductIds = Array.from(
      internal.requiredByProductId.keys()
    ).sort();

    const createdOrder = await prisma.$transaction(async (tx) => {
      for (const productId of sortedProductIds) {
        const reqEntry = internal.requiredByProductId.get(productId)!;
        const updated = await tx.product.updateMany({
          where: {
            id: productId,
            isActive: true,
            stock: { gte: reqEntry.requiredQty },
          },
          data: {
            stock: { decrement: reqEntry.requiredQty },
          },
        });

        if (updated.count === 0) {
          throw new AppError(
            409,
            `Insufficient stock for "${reqEntry.name}"`,
            'INSUFFICIENT_STOCK'
          );
        }
      }

      let orderNumber = generateRandomOrderNumber();
      for (let attempt = 0; attempt < 3; attempt++) {
        const collision = await tx.order.findUnique({
          where: { orderNumber },
          select: { id: true },
        });
        if (!collision) break;
        orderNumber = generateRandomOrderNumber();
      }

      return tx.order.create({
        data: {
          orderNumber,
          userId: context.userId ?? null,
          guestEmail,
          guestLookupToken,
          ipAddress: clientIp,
          status: 'PENDING',
          paymentMethod: 'COD',
          recipientName: input.shipping.recipientName,
          phone: normalizedPhone,
          city: input.shipping.city,
          streetAddress: input.shipping.streetAddress,
          postalCode: input.shipping.postalCode?.trim() || null,
          deliveryNotes: input.shipping.deliveryNotes?.trim() || null,
          subtotal: new Prisma.Decimal((internal.subtotalCents / 100).toFixed(2)),
          shippingFee: new Prisma.Decimal(
            (internal.shippingFeeCents / 100).toFixed(2)
          ),
          discountAmount: new Prisma.Decimal(
            (internal.discountAmountCents / 100).toFixed(2)
          ),
          totalAmount: new Prisma.Decimal(
            (internal.totalAmountCents / 100).toFixed(2)
          ),
          expiresAt,
          items: {
            create: internal.orderItemDrafts.map((draft) => ({
              productId: draft.productId,
              productNameSnap: draft.productNameSnap,
              productSkuSnap: draft.productSkuSnap,
              unitPrice: new Prisma.Decimal(
                (draft.unitPriceCents / 100).toFixed(2)
              ),
              quantity: draft.quantity,
              sourceLabel: draft.sourceLabel,
            })),
          },
        },
        include: orderInclude,
      });
    });

    return serializeOrder(createdOrder, { includeGuestToken: true });
  },

  async listMyOrders(userId: string) {
    const orders = await prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: orderInclude,
    });
    return orders.map((o) => serializeOrder(o, { includeGuestToken: true }));
  },

  async getOrderByNumber(
    orderNumber: string,
    auth: {
      userId?: string;
      isAdmin?: boolean;
      token?: string;
      phone?: string;
    }
  ) {
    const order = await prisma.order.findUnique({
      where: { orderNumber: orderNumber.trim().toUpperCase() },
      include: orderInclude,
    });

    if (!order) {
      throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    if (auth.isAdmin) {
      return serializeOrder(order, {
        includeGuestToken: true,
        includeAdminFields: true,
      });
    }

    const isOwner = Boolean(order.userId && auth.userId === order.userId);
    if (isOwner) {
      return serializeOrder(order, { includeGuestToken: true });
    }

    if (
      auth.token &&
      order.guestLookupToken &&
      timingSafeEqualStrings(auth.token.trim(), order.guestLookupToken)
    ) {
      return serializeOrder(order, { includeGuestToken: true });
    }

    if (auth.phone) {
      const normalizedQueryPhone = normalizePhone(auth.phone);
      if (normalizedQueryPhone === order.phone) {
        // Phone lookup grants read-only status tracking without exposing the secret cancel token
        return serializeOrder(order, { includeGuestToken: false });
      }
    }

    if (!auth.userId && !auth.token && !auth.phone) {
      throw new AppError(
        401,
        'Provide your account session, tracking token, or phone number to view this order',
        'ORDER_AUTH_REQUIRED'
      );
    }

    throw new AppError(
      403,
      'You do not have permission to view this order',
      'FORBIDDEN'
    );
  },

  async cancelOrder(
    orderId: string,
    auth: { userId?: string; token?: string }
  ) {
    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        userId: true,
        guestLookupToken: true,
        status: true,
      },
    });

    if (!existing) {
      throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    const isOwner = Boolean(
      existing.userId && auth.userId && existing.userId === auth.userId
    );
    const hasValidToken = Boolean(
      auth.token &&
        existing.guestLookupToken &&
        timingSafeEqualStrings(auth.token.trim(), existing.guestLookupToken)
    );

    if (!isOwner && !hasValidToken) {
      throw new AppError(
        403,
        'Valid account ownership or guest lookup token is required to cancel this order',
        'FORBIDDEN'
      );
    }

    if (existing.status !== 'PENDING') {
      throw new AppError(
        409,
        `Only PENDING orders can be cancelled by customers (current status: ${existing.status})`,
        'ORDER_NOT_CANCELLABLE'
      );
    }

    const cancelled = await cancelOrderAndRestoreStock({
      orderId,
      allowedFromStatuses: ['PENDING'],
    });

    if (!cancelled) {
      throw new AppError(
        409,
        'Order could not be cancelled because its status just changed',
        'ORDER_NOT_CANCELLABLE'
      );
    }

    return serializeOrder(cancelled, { includeGuestToken: true });
  },
};
