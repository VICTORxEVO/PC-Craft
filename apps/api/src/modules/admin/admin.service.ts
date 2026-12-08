import { Prisma, type OrderStatus } from '@prisma/client';
import type { UpdateOrderStatusInput } from '@ibuildit/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error.middleware.js';
import {
  cancelOrderAndRestoreStock,
  orderInclude,
  serializeOrder,
} from '../orders/orders.service.js';
import {
  productOffersInclude,
  serializeProduct,
} from '../products/products.service.js';
import { serializeMerchantOffer } from '../merchants/merchants.service.js';

export interface AdminOrdersFilter {
  page: number;
  limit: number;
  status?: OrderStatus;
  q?: string;
  phone?: string;
  fromDate?: Date;
  toDate?: Date;
}

export const adminService = {
  async getStats() {
    const [
      groupedOrders,
      totalProducts,
      activeProducts,
      outOfStockCount,
      activeBundlesCount,
      lowStockProducts,
      recentOrders,
      merchantsCount,
      activeMerchantsCount,
      activeOffersCount,
      inStockOffersCount,
      outOfStockOffersCount,
      failedScrapesCount,
      blockedScrapesCount,
      recentFailedOffers,
    ] = await Promise.all([
      prisma.order.groupBy({
        by: ['status'],
        _count: { _all: true },
        _sum: { totalAmount: true },
      }),
      prisma.product.count(),
      prisma.product.count({ where: { isActive: true } }),
      prisma.product.count({ where: { isActive: true, stock: 0 } }),
      prisma.prebuiltBundle.count({ where: { isActive: true } }),
      prisma.product.findMany({
        where: { isActive: true, stock: { lte: 1 } },
        orderBy: [{ stock: 'asc' }, { name: 'asc' }],
        take: 25,
        include: {
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          },
          offers: productOffersInclude,
        },
      }),
      prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: orderInclude,
      }),
      prisma.merchant.count(),
      prisma.merchant.count({ where: { isActive: true } }),
      prisma.merchantOffer.count({ where: { isActive: true } }),
      prisma.merchantOffer.count({
        where: { isActive: true, stockStatus: { in: ['IN_STOCK', 'LOW_STOCK'] } },
      }),
      prisma.merchantOffer.count({
        where: { isActive: true, stockStatus: 'OUT_OF_STOCK' },
      }),
      prisma.merchantOffer.count({
        where: { isActive: true, scrapeStatus: 'FAILED' },
      }),
      prisma.merchantOffer.count({
        where: { isActive: true, scrapeStatus: 'BLOCKED' },
      }),
      prisma.merchantOffer.findMany({
        where: {
          isActive: true,
          scrapeStatus: { in: ['FAILED', 'BLOCKED'] },
        },
        orderBy: { updatedAt: 'desc' },
        take: 12,
        include: {
          merchant: true,
          product: {
            select: { id: true, name: true, slug: true, category: true },
          },
        },
      }),
    ]);

    const ordersByStatus: Record<OrderStatus, number> = {
      PENDING: 0,
      CONFIRMED: 0,
      PACKING: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      CANCELLED: 0,
    };

    let deliveredRevenueCents = 0;
    let pipelineRevenueCents = 0;
    let totalOrders = 0;

    for (const row of groupedOrders) {
      const count = row._count._all;
      const sumCents = Math.round(Number(row._sum.totalAmount ?? 0) * 100);
      ordersByStatus[row.status] = count;
      totalOrders += count;

      if (row.status === 'DELIVERED') {
        deliveredRevenueCents += sumCents;
      } else if (
        row.status === 'CONFIRMED' ||
        row.status === 'PACKING' ||
        row.status === 'SHIPPED'
      ) {
        pipelineRevenueCents += sumCents;
      }
    }

    return {
      revenue: {
        deliveredRevenue: deliveredRevenueCents / 100,
        pipelineRevenue: pipelineRevenueCents / 100,
      },
      pendingConfirmationsCount: ordersByStatus.PENDING,
      ordersByStatus: {
        ...ordersByStatus,
        total: totalOrders,
      },
      catalogSummary: {
        totalProducts,
        activeProducts,
        outOfStockCount,
        activeBundlesCount,
      },
      comparisonSummary: {
        merchantsCount,
        activeMerchantsCount,
        activeOffersCount,
        inStockOffersCount,
        outOfStockOffersCount,
        failedScrapesCount,
        blockedScrapesCount,
        inStockRatePercent:
          activeOffersCount > 0
            ? Math.round((inStockOffersCount / activeOffersCount) * 100)
            : 0,
      },
      recentFailedOffers: recentFailedOffers.map((o) => ({
        ...serializeMerchantOffer(o),
        product: o.product,
      })),
      lowStockParts: lowStockProducts.map(serializeProduct),
      recentOrders: recentOrders.map((o) =>
        serializeOrder(o, { includeGuestToken: true, includeAdminFields: true })
      ),
    };
  },

  async listOrders(filters: AdminOrdersFilter) {
    const andConditions: Prisma.OrderWhereInput[] = [];

    if (filters.status) {
      andConditions.push({ status: filters.status });
    }

    if (filters.phone) {
      const cleanedDigits = filters.phone.replace(/\D/g, '');
      andConditions.push({
        phone: {
          contains: cleanedDigits || filters.phone.trim(),
        },
      });
    }

    if (filters.q) {
      const q = filters.q.trim();
      andConditions.push({
        OR: [
          { orderNumber: { contains: q, mode: 'insensitive' } },
          { recipientName: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q.replace(/[\s\-().]/g, '') || q } },
          { guestEmail: { contains: q, mode: 'insensitive' } },
          { city: { contains: q, mode: 'insensitive' } },
        ],
      });
    }

    if (filters.fromDate || filters.toDate) {
      andConditions.push({
        createdAt: {
          ...(filters.fromDate ? { gte: filters.fromDate } : {}),
          ...(filters.toDate ? { lte: filters.toDate } : {}),
        },
      });
    }

    const where: Prisma.OrderWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const skip = (filters.page - 1) * filters.limit;

    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: filters.limit,
        include: orderInclude,
      }),
    ]);

    return {
      items: orders.map((o) =>
        serializeOrder(o, { includeGuestToken: true, includeAdminFields: true })
      ),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / filters.limit)),
      },
    };
  },

  async updateOrderStatus(orderId: string, input: UpdateOrderStatusInput) {
    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: orderInclude,
    });

    if (!existing) {
      throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    // Allow updating adminNotes in place even on terminal orders when status is unchanged
    if (existing.status === input.status) {
      if (input.adminNotes !== undefined) {
        const updatedNotesOrder = await prisma.order.update({
          where: { id: orderId },
          data: { adminNotes: input.adminNotes },
          include: orderInclude,
        });
        return serializeOrder(updatedNotesOrder, {
          includeGuestToken: true,
          includeAdminFields: true,
        });
      }
      return serializeOrder(existing, {
        includeGuestToken: true,
        includeAdminFields: true,
      });
    }

    if (existing.status === 'DELIVERED' || existing.status === 'CANCELLED') {
      throw new AppError(
        409,
        `Cannot transition an already ${existing.status} order to ${input.status}`,
        'INVALID_ORDER_TRANSITION'
      );
    }

    if (input.status === 'CANCELLED') {
      const cancelled = await cancelOrderAndRestoreStock({
        orderId,
        allowedFromStatuses: ['PENDING', 'CONFIRMED', 'PACKING', 'SHIPPED'],
        adminNotes: input.adminNotes,
      });

      if (!cancelled) {
        throw new AppError(
          409,
          'Order could not be cancelled due to a concurrent status update',
          'INVALID_ORDER_TRANSITION'
        );
      }

      return serializeOrder(cancelled, {
        includeGuestToken: true,
        includeAdminFields: true,
      });
    }

    const now = new Date();
    const nextConfirmedAt =
      existing.confirmedAt ??
      (input.status === 'CONFIRMED' ||
      input.status === 'PACKING' ||
      input.status === 'SHIPPED' ||
      input.status === 'DELIVERED'
        ? now
        : null);

    const nextShippedAt =
      existing.shippedAt ??
      (input.status === 'SHIPPED' || input.status === 'DELIVERED' ? now : null);

    const nextDeliveredAt =
      existing.deliveredAt ?? (input.status === 'DELIVERED' ? now : null);

    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: {
          id: orderId,
          status: { notIn: ['CANCELLED', 'DELIVERED'] },
        },
        data: {
          status: input.status,
          expiresAt: input.status === 'PENDING' ? existing.expiresAt : null,
          confirmedAt: nextConfirmedAt,
          shippedAt: nextShippedAt,
          deliveredAt: nextDeliveredAt,
          ...(input.adminNotes !== undefined
            ? { adminNotes: input.adminNotes }
            : {}),
        },
      });

      if (claimed.count === 0) {
        throw new AppError(
          409,
          'Order status was modified concurrently',
          'INVALID_ORDER_TRANSITION'
        );
      }

      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: orderInclude,
      });
    });

    return serializeOrder(updated, {
      includeGuestToken: true,
      includeAdminFields: true,
    });
  },
};
