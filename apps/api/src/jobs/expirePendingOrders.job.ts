import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { cancelOrderAndRestoreStock } from '../modules/orders/orders.service.js';

export async function expireOverduePendingOrders(now = new Date()) {
  const overdueOrders = await prisma.order.findMany({
    where: {
      status: 'PENDING',
      expiresAt: {
        not: null,
        lt: now,
      },
    },
    select: {
      id: true,
      orderNumber: true,
    },
    take: 100,
  });

  const restoredOrderNumbers: string[] = [];

  for (const overdue of overdueOrders) {
    try {
      const cancelled = await cancelOrderAndRestoreStock({
        orderId: overdue.id,
        allowedFromStatuses: ['PENDING'],
        adminNotes: `Auto-cancelled after ${env.COD_PENDING_EXPIRY_HOURS}h without confirmation`,
      });
      if (cancelled) {
        restoredOrderNumbers.push(cancelled.orderNumber);
      }
    } catch (err) {
      if (env.NODE_ENV !== 'test') {
        console.error(
          `[jobs:expirePendingOrders] Failed to auto-cancel order ${overdue.orderNumber}:`,
          err
        );
      }
    }
  }

  return {
    expiredCount: restoredOrderNumbers.length,
    restoredOrderNumbers,
  };
}

export function startPendingOrderExpiryScheduler(
  intervalMs = 15 * 60 * 1000
): NodeJS.Timeout {
  const runSafe = async () => {
    try {
      const result = await expireOverduePendingOrders();
      if (result.expiredCount > 0) {
        console.log(
          `[jobs:expirePendingOrders] Auto-cancelled ${result.expiredCount} overdue PENDING order(s) and restored stock: ${result.restoredOrderNumbers.join(', ')}`
        );
      }
    } catch (err) {
      console.error('[jobs:expirePendingOrders] Periodic check failed:', err);
    }
  };

  // Initial check 10s after server boot
  const bootTimer = setTimeout(() => {
    void runSafe();
  }, 10_000);
  bootTimer.unref();

  const timer = setInterval(() => {
    void runSafe();
  }, intervalMs);
  timer.unref();

  return timer;
}
