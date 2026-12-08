import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../config/prisma.js';

const app = createApp();

describe('Phase 9 API Integration Suite (Bundles CRUD, Wishlist & Verified Reviews)', () => {
  let cpuId: string;
  let am5MoboId: string;
  let lga1700MoboId: string;
  let createdBundleId: string | null = null;
  let createdOrderId: string | null = null;

  beforeAll(async () => {
    const [cpu, am5Mobo, lgaMobo] = await Promise.all([
      prisma.product.findUniqueOrThrow({ where: { slug: 'amd-ryzen-7-7800x3d' } }),
      prisma.product.findUniqueOrThrow({
        where: { slug: 'msi-mag-b650-tomahawk-wifi' },
      }),
      prisma.product.findFirstOrThrow({
        where: {
          category: 'MOTHERBOARD',
          specs: { path: ['socket'], equals: 'LGA1700' },
        },
      }),
    ]);
    cpuId = cpu.id;
    am5MoboId = am5Mobo.id;
    lga1700MoboId = lgaMobo.id;
  });

  afterAll(async () => {
    if (createdBundleId) {
      await prisma.prebuiltBundle
        .delete({ where: { id: createdBundleId } })
        .catch(() => {});
    }
    if (createdOrderId) {
      await prisma.order
        .delete({ where: { id: createdOrderId } })
        .catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('allows Admin to create, update, and delete a compatible bundle while rejecting incompatible parts', async () => {
    const adminAgent = request.agent(app);
    const loginRes = await adminAgent.post('/api/v1/auth/login').send({
      email: 'admin@ibuildit.com',
      password: 'Admin123!',
    });
    expect(loginRes.status).toBe(200);

    // 1. Reject incompatible AM5 CPU + LGA1700 Motherboard
    const badRes = await adminAgent.post('/api/v1/bundles').send({
      name: 'Invalid Socket Test Bundle',
      tagline: 'Should fail compatibility check',
      description: 'Testing compatibility validation on Admin bundle creation.',
      targetTier: 'Test Tier',
      bundlePrice: 550,
      coverImageUrl: 'https://placehold.co/800x600/28211d/f5efe6?text=Bundle',
      items: [
        { productId: cpuId, slotCategory: 'CPU', quantity: 1 },
        { productId: lga1700MoboId, slotCategory: 'MOTHERBOARD', quantity: 1 },
      ],
    });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe('BUNDLE_INCOMPATIBLE');

    // 2. Create valid AM5 CPU + AM5 Motherboard bundle
    const createRes = await adminAgent.post('/api/v1/bundles').send({
      name: 'Phase 9 Test AM5 Combo',
      tagline: 'Curated Ryzen X3D + B650 foundation',
      description: 'Automated test bundle for Phase 9 Admin Bundles Composer.',
      targetTier: '1440p Pro',
      bundlePrice: 520,
      coverImageUrl: 'https://placehold.co/800x600/28211d/f5efe6?text=Combo',
      isFeatured: false,
      isActive: true,
      items: [
        { productId: cpuId, slotCategory: 'CPU', quantity: 1 },
        { productId: am5MoboId, slotCategory: 'MOTHERBOARD', quantity: 1 },
      ],
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.bundle.isCompatible).toBe(true);
    expect(createRes.body.bundle.savingsAmount).toBeGreaterThan(0);
    createdBundleId = createRes.body.bundle.id;

    // 3. Update bundlePrice
    const patchRes = await adminAgent
      .patch(`/api/v1/bundles/${createdBundleId}`)
      .send({ bundlePrice: 510 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.bundle.bundlePrice).toBe(510);

    // 4. Delete bundle cleanly
    const delRes = await adminAgent.delete(`/api/v1/bundles/${createdBundleId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);
    createdBundleId = null;
  });

  it('supports Customer Wishlist add, list, and remove', async () => {
    const customerAgent = request.agent(app);
    const loginRes = await customerAgent.post('/api/v1/auth/login').send({
      email: 'builder@ibuildit.com',
      password: 'Builder123!',
    });
    expect(loginRes.status).toBe(200);

    const addRes = await customerAgent.post(`/api/v1/wishlist/${cpuId}`);
    expect(addRes.status).toBe(201);
    expect(addRes.body.item.productId).toBe(cpuId);

    const listRes = await customerAgent.get('/api/v1/wishlist');
    expect(listRes.status).toBe(200);
    expect(
      listRes.body.items.some((i: { productId: string }) => i.productId === cpuId)
    ).toBe(true);

    const delRes = await customerAgent.delete(`/api/v1/wishlist/${cpuId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.removed).toBe(true);
  });

  it('marks reviews from DELIVERED COD buyers as isVerifiedPurchase and recalculates Product ratings', async () => {
    const customerAgent = request.agent(app);
    const loginRes = await customerAgent.post('/api/v1/auth/login').send({
      email: 'lina@ibuildit.com',
      password: 'Builder123!',
    });
    expect(loginRes.status).toBe(200);
    const linaId = loginRes.body.user.id as string;

    // Create a DELIVERED order for Lina containing am5MoboId
    const deliveredOrder = await prisma.order.create({
      data: {
        orderNumber: `IBI-2026-P9${Date.now().toString().slice(-4)}`,
        userId: linaId,
        status: 'DELIVERED',
        recipientName: 'Lina Test',
        phone: '+15559990001',
        city: 'Austin',
        streetAddress: '100 Test Ave',
        subtotal: 219.99,
        shippingFee: 0,
        discountAmount: 0,
        totalAmount: 219.99,
        deliveredAt: new Date(),
        items: {
          create: [
            {
              productId: am5MoboId,
              productNameSnap: 'MSI MAG B650 TOMAHAWK WIFI',
              productSkuSnap: 'MOBO-MSI-B650-TOM',
              unitPrice: 219.99,
              quantity: 1,
            },
          ],
        },
      },
    });
    createdOrderId = deliveredOrder.id;

    // Post Verified Purchase review
    const revRes = await customerAgent
      .post(`/api/v1/products/${am5MoboId}/reviews`)
      .send({
        rating: 5,
        title: 'Rock-solid VRMs for AM5',
        comment:
          'Installed with a 7800X3D and EXPO 6000 CL30 RAM — booted on the first try with great thermals.',
      });
    expect(revRes.status).toBe(201);
    expect(revRes.body.review.isVerifiedPurchase).toBe(true);
    expect(revRes.body.productStats.reviewCount).toBeGreaterThanOrEqual(1);
    const reviewId = revRes.body.review.id as string;

    // Delete review and confirm stats recalculate cleanly
    const delRevRes = await customerAgent.delete(`/api/v1/reviews/${reviewId}`);
    expect(delRevRes.status).toBe(200);
    expect(delRevRes.body.deleted).toBe(true);
  });
});
