import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import { createApp } from '../app.js';
import { prisma } from '../config/prisma.js';
import { expireOverduePendingOrders } from '../jobs/expirePendingOrders.job.js';

const app = createApp();

let testLimitedProductId = '';
let seededCpuId = '';
let seededMoboId = '';
let seededBundleId = '';
const createdOrderIds: string[] = [];
const createdBuildIds: string[] = [];

beforeAll(async () => {
  const [cpu, mobo, bundle] = await Promise.all([
    prisma.product.findUniqueOrThrow({
      where: { slug: 'amd-ryzen-7-7800x3d' },
    }),
    prisma.product.findUniqueOrThrow({
      where: { slug: 'msi-mag-b650-tomahawk-wifi' },
    }),
    prisma.prebuiltBundle.findUniqueOrThrow({
      where: { slug: 'warm-sweetspot-1440p' },
    }),
  ]);

  seededCpuId = cpu.id;
  seededMoboId = mobo.id;
  seededBundleId = bundle.id;

  // Create an isolated test product so stock tests never alter seeded inventory permanently
  const limitedProd = await prisma.product.create({
    data: {
      name: 'Phase 5 Limited Edition RTX 4080 Super',
      slug: `phase5-limited-4080s-${Date.now()}`,
      sku: `P5-LIM-${Date.now()}`,
      brand: 'ASUS',
      category: 'GPU',
      description: 'Isolated test GPU for Phase 5 concurrency & COD verification',
      price: new Prisma.Decimal('999.00'),
      discountPrice: new Prisma.Decimal('949.00'),
      stock: 1,
      isActive: true,
      specs: {
        chipsetBrand: 'NVIDIA',
        chipset: 'GeForce RTX 4080 Super',
        vramGb: 16,
        vramType: 'GDDR6X',
        lengthMm: 300,
        slotWidth: 2.5,
        tdpWatts: 320,
        recommendedPsuWatts: 850,
        boostClockMhz: 2640,
      },
    },
  });
  testLimitedProductId = limitedProd.id;
});

afterAll(async () => {
  if (createdOrderIds.length > 0) {
    await prisma.order.deleteMany({
      where: { id: { in: createdOrderIds } },
    });
  }
  if (createdBuildIds.length > 0) {
    await prisma.customBuild.deleteMany({
      where: { id: { in: createdBuildIds } },
    });
  }
  if (testLimitedProductId) {
    await prisma.product.deleteMany({
      where: { id: testLimitedProductId },
    });
  }
  await prisma.$disconnect();
});

describe('Phase 5 Backend Commerce, Concurrency & Anti-Abuse Suite', () => {
  it('validates builds, enforces guest build immutability, and flags unavailableParts', async () => {
    // 1. Validate compatible AM5 CPU + Motherboard pair
    const valRes = await request(app)
      .post('/api/v1/builds/validate')
      .send({
        items: [
          { productId: seededCpuId, slotCategory: 'CPU', quantity: 1 },
          { productId: seededMoboId, slotCategory: 'MOTHERBOARD', quantity: 1 },
        ],
      });
    expect(valRes.status).toBe(200);
    expect(valRes.body.isCompatible).toBe(true);
    expect(valRes.body.wattageBreakdown.estimatedTotalWatts).toBe(175);

    // 2. Guest saves build attempting isPublic: true -> forced to isPublic: false & immutable
    const guestSave = await request(app)
      .post('/api/v1/builds')
      .set('X-Forwarded-For', '203.0.113.10')
      .send({
        name: 'Guest Share Snapshot',
        isPublic: true,
        items: [
          { productId: seededCpuId, slotCategory: 'CPU', quantity: 1 },
          { productId: testLimitedProductId, slotCategory: 'GPU', quantity: 1 },
        ],
      });
    expect(guestSave.status).toBe(201);
    const guestBuild = guestSave.body.build;
    createdBuildIds.push(guestBuild.id);
    expect(guestBuild.isGuestBuild).toBe(true);
    expect(guestBuild.isPublic).toBe(false);

    // Logged-in customer cannot mutate a guest snapshot
    const customerAgent = request.agent(app);
    await customerAgent
      .post('/api/v1/auth/login')
      .send({ email: 'builder@ibuildit.com', password: 'Builder123!' });

    const forbiddenEdit = await customerAgent
      .patch(`/api/v1/builds/${guestBuild.id}`)
      .send({ name: 'Hijacked Name' });
    expect(forbiddenEdit.status).toBe(403);

    // 3. Simulate part going out of stock -> GET /builds/:slug reports unavailableParts
    await prisma.product.update({
      where: { id: testLimitedProductId },
      data: { stock: 0 },
    });

    const slugRes = await request(app).get(`/api/v1/builds/${guestBuild.slug}`);
    expect(slugRes.status).toBe(200);
    expect(slugRes.body.build.hasUnavailableParts).toBe(true);
    expect(slugRes.body.build.unavailableParts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          productId: testLimitedProductId,
          reason: 'OUT_OF_STOCK',
        }),
      ])
    );

    // Restore stock = 1 for subsequent concurrency test
    await prisma.product.update({
      where: { id: testLimitedProductId },
      data: { stock: 1 },
    });
  });

  it('lists curated pre-built bundles and computes accurate bundle savings & live quotes', async () => {
    const bundlesRes = await request(app).get('/api/v1/bundles?featured=true');
    expect(bundlesRes.status).toBe(200);
    expect(bundlesRes.body.items.length).toBeGreaterThanOrEqual(3);

    const sweetSpotRes = await request(app).get(
      '/api/v1/bundles/warm-sweetspot-1440p'
    );
    expect(sweetSpotRes.status).toBe(200);
    expect(sweetSpotRes.body.bundle.savingsAmount).toBe(85);
    expect(sweetSpotRes.body.bundle.inStock).toBe(true);

    // Live Cart Quote with 1 bundle (qualifies for free shipping >= $500)
    const quoteRes = await request(app)
      .post('/api/v1/orders/quote')
      .send({
        bundles: [{ bundleId: seededBundleId, quantity: 1 }],
      });
    expect(quoteRes.status).toBe(200);
    expect(quoteRes.body.quote.isValidForCheckout).toBe(true);
    expect(quoteRes.body.quote.pricing.discountAmount).toBe(85);
    expect(quoteRes.body.quote.pricing.shippingFee).toBe(0);
    expect(quoteRes.body.quote.pricing.totalAmount).toBe(
      sweetSpotRes.body.bundle.bundlePrice
    );
  });

  it('prevents negative stock under 5 concurrent COD checkouts for the last unit in stock & guards price drift', async () => {
    // 1. Price-Drift Guard: Send outdated expectedTotalAmount -> 409 PRICE_DRIFT
    const driftRes = await request(app)
      .post('/api/v1/orders/cod')
      .set('X-Forwarded-For', '198.51.100.1')
      .send({
        items: [{ productId: testLimitedProductId, quantity: 1 }],
        expectedTotalAmount: 500.0, // Real price is 949.00 (>=500 -> $0 shipping)
        shipping: {
          recipientName: 'Drift Tester',
          phone: '+213661000001',
          city: 'Algiers',
          streetAddress: '1 Rue Test',
        },
      });
    expect(driftRes.status).toBe(409);
    expect(driftRes.body.error.code).toBe('PRICE_DRIFT');
    expect(driftRes.body.error.details.quote.pricing.totalAmount).toBe(949);

    // 2. Concurrent Race Test: 5 buyers simultaneously order the 1 remaining unit!
    const concurrentRequests = Array.from({ length: 5 }, (_, idx) =>
      request(app)
        .post('/api/v1/orders/cod')
        .set('X-Forwarded-For', `198.51.100.${10 + idx}`)
        .send({
          items: [{ productId: testLimitedProductId, quantity: 1 }],
          expectedTotalAmount: 949.0,
          shipping: {
            recipientName: `Concurrent Buyer ${idx + 1}`,
            phone: `+21366110000${idx}`,
            city: 'Algiers',
            streetAddress: `${idx + 1} Boulevard Concurrency`,
          },
        })
    );

    const responses = await Promise.all(concurrentRequests);
    const winners = responses.filter((r) => r.status === 201);
    const losers = responses.filter((r) => r.status === 409);

    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(4);

    const winningOrder = winners[0]!.body.order;
    createdOrderIds.push(winningOrder.id);
    expect(winningOrder.orderNumber).toMatch(/^IBI-\d{4}-[A-Z0-9]{6}$/);
    expect(winningOrder.guestLookupToken).toBeTruthy();

    // Verify DB stock is strictly 0 (never -1!)
    const prodAfterRace = await prisma.product.findUniqueOrThrow({
      where: { id: testLimitedProductId },
    });
    expect(prodAfterRace.stock).toBe(0);

    // 3. Guest tracking via phone (omits secret token) vs via guestLookupToken
    const unauthTrack = await request(app).get(
      `/api/v1/orders/${winningOrder.orderNumber}`
    );
    expect(unauthTrack.status).toBe(401);

    const phoneTrack = await request(app).get(
      `/api/v1/orders/${winningOrder.orderNumber}?phone=${encodeURIComponent(winningOrder.phone)}`
    );
    expect(phoneTrack.status).toBe(200);
    expect(phoneTrack.body.order.guestLookupToken).toBeUndefined();

    // 4. Guest cancels PENDING order using secret guestLookupToken -> restores stock to 1
    const cancelRes = await request(app)
      .patch(`/api/v1/orders/${winningOrder.id}/cancel`)
      .send({ token: winningOrder.guestLookupToken });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.order.status).toBe('CANCELLED');

    const prodAfterCancel = await prisma.product.findUniqueOrThrow({
      where: { id: testLimitedProductId },
    });
    expect(prodAfterCancel.stock).toBe(1);
  });

  it('enforces max 2 active PENDING orders per phone/IP, auto-cancels expired 48h orders, and runs Admin fulfillment', async () => {
    // Increase test product stock to 5 for multi-order workflow tests
    await prisma.product.update({
      where: { id: testLimitedProductId },
      data: { stock: 5 },
    });

    // Order #1 with formatted phone "+213 770 11 22 33"
    const order1Res = await request(app)
      .post('/api/v1/orders/cod')
      .set('X-Forwarded-For', '203.0.113.51')
      .send({
        items: [{ productId: testLimitedProductId, quantity: 1 }],
        shipping: {
          recipientName: 'Cap Tester',
          phone: '+213 770 11 22 33',
          city: 'Oran',
          streetAddress: '10 Rue Cap',
        },
      });
    expect(order1Res.status).toBe(201);
    const order1 = order1Res.body.order;
    createdOrderIds.push(order1.id);

    // Order #2 with differently formatted same phone "+213-770-112233" from different IP
    const order2Res = await request(app)
      .post('/api/v1/orders/cod')
      .set('X-Forwarded-For', '203.0.113.52')
      .send({
        items: [{ productId: testLimitedProductId, quantity: 1 }],
        shipping: {
          recipientName: 'Cap Tester',
          phone: '+213-770-112233',
          city: 'Oran',
          streetAddress: '10 Rue Cap',
        },
      });
    expect(order2Res.status).toBe(201);
    const order2 = order2Res.body.order;
    createdOrderIds.push(order2.id);

    // Order #3 from same phone must be blocked with 429 COD_PENDING_LIMIT_REACHED
    const blockedRes = await request(app)
      .post('/api/v1/orders/cod')
      .set('X-Forwarded-For', '203.0.113.53')
      .send({
        items: [{ productId: testLimitedProductId, quantity: 1 }],
        shipping: {
          recipientName: 'Cap Tester',
          phone: '+213770112233',
          city: 'Oran',
          streetAddress: '10 Rue Cap',
        },
      });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.error.code).toBe('COD_PENDING_LIMIT_REACHED');

    // Stock should currently be 5 - 2 = 3
    const midStock = await prisma.product.findUniqueOrThrow({
      where: { id: testLimitedProductId },
    });
    expect(midStock.stock).toBe(3);

    // Simulate Order #1 passing 48h expiry -> run expireOverduePendingOrders()
    await prisma.order.update({
      where: { id: order1.id },
      data: { expiresAt: new Date(Date.now() - 60 * 60 * 1000) },
    });

    const expiryResult = await expireOverduePendingOrders();
    expect(expiryResult.expiredCount).toBeGreaterThanOrEqual(1);
    expect(expiryResult.restoredOrderNumbers).toContain(order1.orderNumber);

    // Stock restored from 3 -> 4!
    const stockAfterExpiry = await prisma.product.findUniqueOrThrow({
      where: { id: testLimitedProductId },
    });
    expect(stockAfterExpiry.stock).toBe(4);

    // Admin logs in, checks /admin/stats & transitions Order #2 -> CONFIRMED -> DELIVERED
    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ibuildit.com', password: 'Admin123!' });

    const confirmRes = await adminAgent
      .patch(`/api/v1/admin/orders/${order2.id}/status`)
      .send({
        status: 'CONFIRMED',
        adminNotes: 'Verified by phone call with customer',
      });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.order.status).toBe('CONFIRMED');
    expect(confirmRes.body.order.expiresAt).toBeNull();
    expect(confirmRes.body.order.confirmedAt).toBeTruthy();

    const deliverRes = await adminAgent
      .patch(`/api/v1/admin/orders/${order2.id}/status`)
      .send({ status: 'DELIVERED' });
    expect(deliverRes.status).toBe(200);
    expect(deliverRes.body.order.status).toBe('DELIVERED');
    expect(deliverRes.body.order.deliveredAt).toBeTruthy();

    // Delivered order cannot be cancelled
    const invalidCancel = await adminAgent
      .patch(`/api/v1/admin/orders/${order2.id}/status`)
      .send({ status: 'CANCELLED' });
    expect(invalidCancel.status).toBe(409);

    // Admin stats & order list reflect delivered revenue
    const statsRes = await adminAgent.get('/api/v1/admin/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.revenue.deliveredRevenue).toBeGreaterThanOrEqual(949);
    expect(statsRes.body.catalogSummary.activeBundlesCount).toBeGreaterThanOrEqual(4);

    const adminOrdersRes = await adminAgent.get(
      `/api/v1/admin/orders?q=${order2.orderNumber}`
    );
    expect(adminOrdersRes.status).toBe(200);
    expect(adminOrdersRes.body.items).toHaveLength(1);
  });
});
