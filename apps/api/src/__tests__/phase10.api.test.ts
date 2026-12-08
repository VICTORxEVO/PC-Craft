import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../config/prisma.js';
import { builderService } from '../modules/builder/builder.service.js';

const app = createApp();

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

describe('Phase 10 API Integration Suite (Community Showcase, Upvotes & Build Photo Uploads)', () => {
  let cpuId: string;
  let moboId: string;
  let createdBuildId: string | null = null;

  beforeAll(async () => {
    const [cpu, mobo] = await Promise.all([
      prisma.product.findUniqueOrThrow({ where: { slug: 'amd-ryzen-7-7800x3d' } }),
      prisma.product.findUniqueOrThrow({
        where: { slug: 'msi-mag-b650-tomahawk-wifi' },
      }),
    ]);
    cpuId = cpu.id;
    moboId = mobo.id;
  });

  afterAll(async () => {
    if (createdBuildId) {
      const existing = await prisma.customBuild.findUnique({
        where: { id: createdBuildId },
      });
      if (existing && existing.userId) {
        await builderService
          .deleteBuild(createdBuildId, {
            userId: existing.userId,
            isAdmin: true,
          })
          .catch(() => {});
      }
    }
    await prisma.$disconnect();
  });

  it('publishes a build to /builds/community, enforces max 3 showcase photos & ownership, and toggles upvotes accurately', async () => {
    const builderAgent = request.agent(app);
    const linaAgent = request.agent(app);

    const [login1, login2] = await Promise.all([
      builderAgent.post('/api/v1/auth/login').send({
        email: 'builder@ibuildit.com',
        password: 'Builder123!',
      }),
      linaAgent.post('/api/v1/auth/login').send({
        email: 'lina@ibuildit.com',
        password: 'Builder123!',
      }),
    ]);
    expect(login1.status).toBe(200);
    expect(login2.status).toBe(200);

    // 1. Builder saves a private build first
    const createRes = await builderAgent.post('/api/v1/builds').send({
      name: 'Phase 10 Warm Walnut Showcase Rig',
      description: 'Custom AM5 showcase build with uploaded photos.',
      isPublic: false,
      items: [
        { productId: cpuId, slotCategory: 'CPU', quantity: 1 },
        { productId: moboId, slotCategory: 'MOTHERBOARD', quantity: 1 },
      ],
    });
    expect(createRes.status).toBe(201);
    createdBuildId = createRes.body.build.id as string;
    const slug = createRes.body.build.slug as string;

    // 2. Another customer (Lina) cannot upload photos to Builder's rig
    const forbiddenUpload = await linaAgent
      .post(`/api/v1/builds/${createdBuildId}/images`)
      .attach('file', TINY_PNG, { filename: 'rig.png', contentType: 'image/png' });
    expect(forbiddenUpload.status).toBe(403);

    // 3. Owner uploads 3 showcase photos cleanly, and 4th photo is rejected (cap = 3)
    for (let i = 1; i <= 3; i++) {
      const upRes = await builderAgent
        .post(`/api/v1/builds/${createdBuildId}/images`)
        .attach('file', TINY_PNG, {
          filename: `rig-${i}.png`,
          contentType: 'image/png',
        });
      expect(upRes.status).toBe(201);
      expect(upRes.body.build.showcaseImages).toHaveLength(i);
    }

    const fourthRes = await builderAgent
      .post(`/api/v1/builds/${createdBuildId}/images`)
      .attach('file', TINY_PNG, {
        filename: 'rig-4.png',
        contentType: 'image/png',
      });
    expect(fourthRes.status).toBe(400);
    expect(fourthRes.body.error.code).toBe('MAX_BUILD_IMAGES_REACHED');

    // 4. Publish to Community Showcase via PATCH /builds/:id
    const pubRes = await builderAgent
      .patch(`/api/v1/builds/${createdBuildId}`)
      .send({ isPublic: true });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.build.isPublic).toBe(true);

    // 5. Lina upvotes the build -> likesCount = 1, viewerHasLiked = true
    const like1 = await linaAgent.post(`/api/v1/builds/${createdBuildId}/like`);
    expect(like1.status).toBe(200);
    expect(like1.body.liked).toBe(true);
    expect(like1.body.likesCount).toBe(1);

    // 6. Verify /builds/community search by CPU name ("7800X3D") returns the build with viewerHasLiked = true for Lina
    const commRes = await linaAgent.get(
      '/api/v1/builds/community?q=7800X3D&sort=newest'
    );
    expect(commRes.status).toBe(200);
    const found = commRes.body.items.find(
      (b: { id: string }) => b.id === createdBuildId
    );
    expect(found).toBeDefined();
    expect(found.viewerHasLiked).toBe(true);
    expect(found.likesCount).toBe(1);
    expect(found.showcaseImages).toHaveLength(3);

    // 7. Lina toggles upvote off -> likesCount = 0
    const unlikeRes = await linaAgent.post(
      `/api/v1/builds/${createdBuildId}/like`
    );
    expect(unlikeRes.status).toBe(200);
    expect(unlikeRes.body.liked).toBe(false);
    expect(unlikeRes.body.likesCount).toBe(0);

    // 8. Verify slug lookup also reflects updated state
    const slugRes = await linaAgent.get(`/api/v1/builds/${slug}`);
    expect(slugRes.status).toBe(200);
    expect(slugRes.body.build.likesCount).toBe(0);

    // 9. Owner deletes build (cleans up all 3 local showcase photos)
    const delRes = await builderAgent.delete(`/api/v1/builds/${createdBuildId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);
    createdBuildId = null;
  });
});
