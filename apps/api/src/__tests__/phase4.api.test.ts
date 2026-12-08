import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../config/prisma.js';
import { UPLOADS_ROOT_DIR } from '../modules/uploads/uploads.service.js';

const app = createApp();
const TEST_EMAIL = `phase4-tester-${Date.now()}@ibuildit.com`;

// Minimal valid 1x1 transparent PNG
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

function extractCookieValue(
  setCookieHeader: string[] | string | undefined,
  cookieName: string
): string | null {
  if (!setCookieHeader) return null;
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : [setCookieHeader];
  for (const raw of list) {
    if (raw.startsWith(`${cookieName}=`)) {
      return raw.split(';')[0]!.slice(cookieName.length + 1);
    }
  }
  return null;
}

afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: TEST_EMAIL },
  });
  await prisma.$disconnect();
});

describe('Phase 4 Backend Core Integration Suite', () => {
  it('serves /api/v1/health and structured 404 JSON responses', async () => {
    const healthRes = await request(app).get('/api/v1/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const missingRes = await request(app).get('/api/v1/unknown-endpoint');
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('NOT_FOUND');
  });

  it('supports multi-device sessions, refresh token rotation, replay protection & logout-all', async () => {
    // 1. Register new customer
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Phase 4 Builder',
      email: TEST_EMAIL,
      password: 'Password123!',
      phone: '+213555998877',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.email).toBe(TEST_EMAIL);
    expect(regRes.body.user.passwordHash).toBeUndefined();

    // 2. Log in simultaneously on Device A (Desktop) and Device B (Mobile)
    const deviceA = request.agent(app);
    const deviceB = request.agent(app);

    const loginA = await deviceA
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Desktop-Firefox')
      .send({ email: TEST_EMAIL, password: 'Password123!' });
    expect(loginA.status).toBe(200);
    const initialRefreshTokenA = extractCookieValue(
      loginA.headers['set-cookie'],
      'ibuildit_refresh'
    );
    expect(initialRefreshTokenA).toBeTruthy();

    const loginB = await deviceB
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Mobile-Safari')
      .send({ email: TEST_EMAIL, password: 'Password123!' });
    expect(loginB.status).toBe(200);

    // Verify activeSessionsCount includes register + Device A + Device B = 3
    const meA = await deviceA.get('/api/v1/auth/me');
    expect(meA.status).toBe(200);
    expect(meA.body.activeSessionsCount).toBe(3);

    // 3. Rotate Device A's refresh token
    const refreshA = await deviceA.post('/api/v1/auth/refresh');
    expect(refreshA.status).toBe(200);

    // Replaying Device A's old refresh token must fail with 401
    const replayAttempt = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`ibuildit_refresh=${initialRefreshTokenA}`]);
    expect(replayAttempt.status).toBe(401);

    // 4. Logging out Device A does NOT invalidate Device B
    const logoutA = await deviceA.post('/api/v1/auth/logout');
    expect(logoutA.status).toBe(200);

    const meBMid = await deviceB.get('/api/v1/auth/me');
    expect(meBMid.status).toBe(200);
    expect(meBMid.body.user.email).toBe(TEST_EMAIL);

    // Update profile on Device B
    const profileUpdate = await deviceB
      .patch('/api/v1/auth/profile')
      .send({ city: 'Constantine', streetAddress: '5 Rue Larbi Ben Mhidi' });
    expect(profileUpdate.status).toBe(200);
    expect(profileUpdate.body.user.city).toBe('Constantine');

    // 5. Logout-all revokes all remaining sessions across devices
    const logoutAllRes = await deviceB.post('/api/v1/auth/logout-all');
    expect(logoutAllRes.status).toBe(200);
    expect(logoutAllRes.body.revokedSessions).toBeGreaterThanOrEqual(1);
  });

  it('enforces Admin RBAC on /uploads, saves LOCAL images, and cleans up on product delete', async () => {
    // Customer cannot access /uploads/config
    const customerAgent = request.agent(app);
    await customerAgent
      .post('/api/v1/auth/login')
      .send({ email: 'builder@ibuildit.com', password: 'Builder123!' });

    const forbiddenConfig = await customerAgent.get('/api/v1/uploads/config');
    expect(forbiddenConfig.status).toBe(403);

    // Admin logs in
    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ibuildit.com', password: 'Admin123!' });
    expect(adminLogin.status).toBe(200);

    const configRes = await adminAgent.get('/api/v1/uploads/config');
    expect(configRes.status).toBe(200);
    expect(configRes.body.providers.LOCAL).toBe(true);

    // Reject non-image MIME type
    const badMime = await adminAgent
      .post('/api/v1/uploads/image')
      .field('folder', 'products')
      .attach('file', Buffer.from('not-an-image'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(badMime.status).toBe(400);

    // Upload valid PNG to LOCAL storage
    const uploadRes = await adminAgent
      .post('/api/v1/uploads/image')
      .field('folder', 'products')
      .field('provider', 'LOCAL')
      .attach('file', TINY_PNG_BUFFER, {
        filename: 'test-gpu.png',
        contentType: 'image/png',
      });
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.storageProvider).toBe('LOCAL');
    expect(uploadRes.body.url).toMatch(/^\/uploads\/products\/.+\.png$/);

    const diskPath = path.join(UPLOADS_ROOT_DIR, uploadRes.body.storageKey);
    const statBefore = await fs.stat(diskPath);
    expect(statBefore.isFile()).toBe(true);

    // Static serving check
    const staticRes = await request(app).get(uploadRes.body.url);
    expect(staticRes.status).toBe(200);

    // Admin creates product with invalid specs -> rejected 400
    const invalidProd = await adminAgent.post('/api/v1/products').send({
      name: 'Invalid Test GPU',
      sku: `SKU-INVALID-${Date.now()}`,
      brand: 'ASUS',
      category: 'GPU',
      description: 'Testing Zod category spec validation on create',
      price: 499.99,
      stock: 5,
      specs: { socket: 'AM5' }, // Wrong category specs!
    });
    expect(invalidProd.status).toBe(400);
    expect(invalidProd.body.error.code).toBe('VALIDATION_ERROR');

    // Admin creates valid product referencing uploaded LOCAL image
    const createRes = await adminAgent.post('/api/v1/products').send({
      name: 'Test Radeon RX 7700 XT Warm Edition',
      sku: `SKU-RX7700XT-${Date.now()}`,
      brand: 'Sapphire',
      category: 'GPU',
      description: '12GB GDDR6 1440p graphics card created in integration test',
      price: 419.99,
      discountPrice: 399.99,
      stock: 8,
      specs: {
        chipsetBrand: 'AMD',
        chipset: 'Radeon RX 7700 XT',
        vramGb: 12,
        vramType: 'GDDR6',
        lengthMm: 280,
        slotWidth: 2.5,
        tdpWatts: 245,
        recommendedPsuWatts: 700,
        boostClockMhz: 2544,
      },
      images: [
        {
          url: uploadRes.body.url,
          storageProvider: 'LOCAL',
          storageKey: uploadRes.body.storageKey,
          altText: 'Test GPU',
          isPrimary: true,
          sortOrder: 0,
        },
      ],
    });
    expect(createRes.status).toBe(201);
    const createdProductId = createRes.body.product.id as string;
    expect(createRes.body.product.effectivePrice).toBe(399.99);

    // Update stock via PATCH
    const patchRes = await adminAgent
      .patch(`/api/v1/products/${createdProductId}`)
      .send({ stock: 12 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.product.stock).toBe(12);

    // Unreferenced product hard-deletes and removes local file from disk
    const delRes = await adminAgent.delete(
      `/api/v1/products/${createdProductId}`
    );
    expect(delRes.status).toBe(200);
    expect(delRes.body.action).toBe('DELETED');

    await expect(fs.stat(diskPath)).rejects.toThrow();

    // Referenced seeded product soft-archives instead of deleting
    const seededCpu = await request(app).get(
      '/api/v1/products/amd-ryzen-7-7800x3d'
    );
    expect(seededCpu.status).toBe(200);
    const seededId = seededCpu.body.product.id as string;

    const archiveRes = await adminAgent.delete(`/api/v1/products/${seededId}`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.action).toBe('ARCHIVED');
    expect(archiveRes.body.isActive).toBe(false);

    // Restore seeded CPU back to active
    const restoreRes = await adminAgent
      .patch(`/api/v1/products/${seededId}`)
      .send({ isActive: true });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.product.isActive).toBe(true);
  });

  it('filters JSONB hardware specs via GIN/$queryRaw and computes dynamic category facets', async () => {
    // 1. AM5 + DDR5 Motherboards
    const moboRes = await request(app).get(
      '/api/v1/products?category=MOTHERBOARD&socket=AM5&memoryType=DDR5&sort=price_asc'
    );
    expect(moboRes.status).toBe(200);
    expect(moboRes.body.items.length).toBe(3);
    for (const item of moboRes.body.items) {
      expect(item.category).toBe('MOTHERBOARD');
      expect(item.specs.socket).toBe('AM5');
      expect(item.specs.memoryType).toBe('DDR5');
    }
    // Verify price_asc sort order
    expect(moboRes.body.items[0].effectivePrice).toBeLessThanOrEqual(
      moboRes.body.items[1].effectivePrice
    );

    // 2. Numeric JSONB range + boolean containment: PSU >= 850W AND atx3Ready=true
    const psuRes = await request(app).get(
      '/api/v1/products?category=PSU&minWattage=850&atx3Ready=true'
    );
    expect(psuRes.status).toBe(200);
    expect(psuRes.body.items.length).toBe(3);
    for (const psu of psuRes.body.items) {
      expect(psu.specs.wattage).toBeGreaterThanOrEqual(850);
      expect(psu.specs.atx3Ready).toBe(true);
    }

    // 3. JSONB array containment: Coolers supporting LGA1851
    const coolerRes = await request(app).get(
      '/api/v1/products?category=CPU_COOLER&supportedSockets=LGA1851'
    );
    expect(coolerRes.status).toBe(200);
    expect(coolerRes.body.items.length).toBe(4);
    for (const cooler of coolerRes.body.items) {
      expect(cooler.specs.supportedSockets).toContain('LGA1851');
    }

    // 4. Category Facets
    const facetsRes = await request(app).get(
      '/api/v1/products/facets?category=GPU'
    );
    expect(facetsRes.status).toBe(200);
    expect(facetsRes.body.categories).toHaveLength(8);
    expect(facetsRes.body.priceRange.min).toBeGreaterThan(0);
    expect(
      facetsRes.body.specs.chipsetBrands.map(
        (b: { value: string }) => b.value
      )
    ).toEqual(expect.arrayContaining(['AMD', 'NVIDIA']));
  });
});
