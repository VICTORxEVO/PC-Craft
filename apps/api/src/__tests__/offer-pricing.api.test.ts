import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { MerchantStockStatus } from '@prisma/client';
import { createApp } from '../app.js';
import { prisma } from '../config/prisma.js';

const app = createApp();
const tag = `offerprice${Date.now()}`;

type OfferSeed = {
  priceMad: number | null;
  stockStatus: MerchantStockStatus;
  isActive?: boolean;
  merchant?: 'inactive';
};

// Each product's stored reference price disagrees with its offers on purpose.
// The lowest and highest prices lie outside the seeded catalog's range.
const cases: Array<{
  key: string;
  reference: number;
  discount?: number;
  offers: OfferSeed[];
  expected: number;
}> = [
  {
    key: 'cheapest-in-stock',
    reference: 100,
    offers: [
      { priceMad: 900000, stockStatus: 'IN_STOCK' },
      { priceMad: 950000, stockStatus: 'IN_STOCK' },
    ],
    expected: 900000,
  },
  {
    key: 'in-stock-beats-cheaper-sold-out',
    reference: 5000,
    offers: [
      { priceMad: 5, stockStatus: 'OUT_OF_STOCK' },
      { priceMad: 7, stockStatus: 'IN_STOCK' },
    ],
    expected: 7,
  },
  {
    key: 'in-stock-beats-cheaper-low-stock',
    reference: 5000,
    offers: [
      { priceMad: 750, stockStatus: 'LOW_STOCK' },
      { priceMad: 800, stockStatus: 'IN_STOCK' },
    ],
    expected: 800,
  },
  {
    key: 'preorder-beats-cheaper-sold-out',
    reference: 5000,
    offers: [
      { priceMad: 850, stockStatus: 'OUT_OF_STOCK' },
      { priceMad: 900, stockStatus: 'PREORDER' },
    ],
    expected: 900,
  },
  {
    key: 'unpriced-in-stock-uses-reference',
    reference: 1000,
    offers: [
      { priceMad: null, stockStatus: 'IN_STOCK' },
      { priceMad: 60, stockStatus: 'OUT_OF_STOCK' },
    ],
    expected: 1000,
  },
  {
    key: 'inactive-ignored',
    reference: 1100,
    offers: [
      { priceMad: 70, stockStatus: 'IN_STOCK', isActive: false },
      { priceMad: 80, stockStatus: 'IN_STOCK', merchant: 'inactive' },
    ],
    expected: 1100,
  },
  {
    key: 'no-offers-uses-discount',
    reference: 1300,
    discount: 1200,
    offers: [],
    expected: 1200,
  },
];

const idByKey = new Map<string, string>();
const buildIds: string[] = [];
const ascending = [...cases].sort((a, b) => a.expected - b.expected);

type Item = { id: string; effectivePrice: number };

async function search(params: string): Promise<Item[]> {
  const res = await request(app).get(`/api/v1/products?q=${tag}&${params}`);
  expect(res.status).toBe(200);
  return res.body.items;
}

describe('Catalog and build prices follow the best merchant offer', () => {
  beforeAll(async () => {
    const [activeA, activeB, inactive] = await Promise.all(
      ['a', 'b', 'off'].map((suffix) =>
        prisma.merchant.create({
          data: {
            name: `${tag} ${suffix}`,
            slug: `${tag}-${suffix}`,
            websiteUrl: 'https://example.com',
            isActive: suffix !== 'off',
          },
        })
      )
    );

    for (const c of cases) {
      const product = await prisma.product.create({
        data: {
          name: `${tag} ${c.key}`,
          slug: `${tag}-${c.key}`,
          sku: `${tag}-${c.key}`,
          brand: tag,
          category: 'GPU',
          description: 'Offer price test part',
          price: c.reference,
          discountPrice: c.discount ?? null,
          stock: 5,
          specs: {},
          offers: {
            create: c.offers.map((o, i) => ({
              merchantId:
                o.merchant === 'inactive'
                  ? inactive!.id
                  : i === 0
                    ? activeA!.id
                    : activeB!.id,
              productUrl: 'https://example.com/part',
              priceMad: o.priceMad,
              stockStatus: o.stockStatus,
              isActive: o.isActive ?? true,
            })),
          },
        },
      });
      idByKey.set(c.key, product.id);
    }

    // Saved totals are in the opposite order to the live totals.
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: 'builder@ibuildit.com' },
    });
    for (const [key, savedTotal] of [
      ['cheapest-in-stock', 1],
      ['in-stock-beats-cheaper-sold-out', 99999],
    ] as const) {
      const build = await prisma.customBuild.create({
        data: {
          userId: user.id,
          name: `${tag} build ${key}`,
          slug: `${tag}-build-${key}`,
          totalPrice: savedTotal,
          estimatedWattage: 100,
          isPublic: true,
          items: {
            create: {
              productId: idByKey.get(key)!,
              slotCategory: 'GPU',
              quantity: 2,
            },
          },
        },
      });
      buildIds.push(build.id);
    }
  });

  afterAll(async () => {
    await prisma.customBuild.deleteMany({ where: { id: { in: buildIds } } });
    await prisma.product.deleteMany({ where: { brand: tag } });
    await prisma.merchant.deleteMany({ where: { slug: { startsWith: tag } } });
    await prisma.$disconnect();
  });

  it('sorts by the displayed price in both directions', async () => {
    const asc = await search('sort=price_asc');
    expect(asc.map((p) => p.effectivePrice)).toEqual(
      ascending.map((c) => c.expected)
    );
    expect(asc.map((p) => p.id)).toEqual(
      ascending.map((c) => idByKey.get(c.key))
    );

    const desc = await search('sort=price_desc');
    expect(desc.map((p) => p.id)).toEqual(asc.map((p) => p.id).reverse());
  });

  it('filters by the displayed price, bounds included', async () => {
    const items = await search('minPrice=800&maxPrice=1000&sort=price_asc');
    expect(items.map((p) => p.effectivePrice)).toEqual([800, 900, 1000]);
  });

  it('reflects an offer price change immediately', async () => {
    const id = idByKey.get('cheapest-in-stock')!;
    await prisma.merchantOffer.updateMany({
      where: { productId: id, priceMad: 950000 },
      data: { priceMad: 3 },
    });
    try {
      expect((await search('sort=price_asc'))[0]).toMatchObject({
        id,
        effectivePrice: 3,
      });
      expect((await search('maxPrice=5')).map((p) => p.id)).toEqual([id]);
    } finally {
      await prisma.merchantOffer.updateMany({
        where: { productId: id, priceMad: 3 },
        data: { priceMad: 950000 },
      });
    }
  });

  it('reports a facet price range matching the displayed prices', async () => {
    const facets = await request(app).get(
      '/api/v1/products/facets?category=GPU'
    );
    expect(facets.status).toBe(200);
    expect(facets.body.priceRange).toEqual({ min: 7, max: 900000 });
  });

  it('totals a build from the best offers', async () => {
    const res = await request(app)
      .post('/api/v1/builds/validate')
      .send({
        items: [
          {
            productId: idByKey.get('in-stock-beats-cheaper-sold-out'),
            slotCategory: 'GPU',
            quantity: 2,
          },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.totalPrice).toBe(14);
  });

  it('sorts and filters community builds by their live total', async () => {
    const asc = await request(app).get(
      `/api/v1/builds/community?q=${tag}&sort=price_asc`
    );
    expect(asc.status).toBe(200);
    expect(
      asc.body.items.map((b: { liveTotalPrice: number }) => b.liveTotalPrice)
    ).toEqual([14, 1800000]);

    const cheap = await request(app).get(
      `/api/v1/builds/community?q=${tag}&maxPrice=2000`
    );
    expect(cheap.body.pagination.total).toBe(1);
    expect(cheap.body.items[0].liveTotalPrice).toBe(14);
  });
});
