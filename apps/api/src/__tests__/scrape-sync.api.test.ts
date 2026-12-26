import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '../config/prisma.js';
import {
  startOfferScrapeScheduler,
  stopOfferScrapeScheduler,
} from '../jobs/scrapeOffers.job.js';
import { discoveryService } from '../modules/scraper/discovery.service.js';
import { scraperService } from '../modules/scraper/scraper.service.js';
import { safeFetchExternal } from '../utils/safeFetch.js';

// No test here may reach a real store.
vi.mock('../utils/safeFetch.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/safeFetch.js')>()),
  safeFetchExternal: vi.fn(async () => {
    throw new Error('Network disabled in tests');
  }),
}));

const tag = `sync-${Date.now()}`;
const HOUR_MS = 60 * 60 * 1000;
const hoursAgo = (h: number) => new Date(Date.now() - h * HOUR_MS);

let merchantId = '';
const offerIds: Record<string, string> = {};

/** Records which offers a sync checks, without fetching or writing anything. */
function recordScrapes() {
  const checked: string[] = [];
  vi.spyOn(scraperService, 'scrapeSingleOffer').mockImplementation(
    async (id) => {
      checked.push(id);
      return { offerId: id, status: 'FAILED', error: 'stub' };
    }
  );
  return checked;
}

beforeAll(async () => {
  const merchant = await prisma.merchant.create({
    data: { name: tag, slug: tag, websiteUrl: 'https://example.com' },
  });
  merchantId = merchant.id;

  for (const [key, lastScrapedAt] of [
    ['recent', hoursAgo(1)],
    ['oldest', hoursAgo(48)],
    ['never', null],
    ['old', hoursAgo(10)],
  ] as const) {
    const product = await prisma.product.create({
      data: {
        name: `${tag} ${key}`,
        slug: `${tag}-${key}`,
        sku: `${tag}-${key}`,
        brand: tag,
        category: 'CASE',
        description: 'Scrape sync test part',
        price: 500,
        specs: {},
        isActive: false,
        offers: {
          create: {
            merchantId,
            productUrl: 'https://example.com/part',
            lastScrapedAt,
          },
        },
      },
      include: { offers: true },
    });
    offerIds[key] = product.offers[0]!.id;
  }
});

afterEach(() => {
  stopOfferScrapeScheduler();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await prisma.product.deleteMany({ where: { brand: tag } });
  await prisma.merchant.deleteMany({ where: { id: merchantId } });
  await prisma.$disconnect();
});

describe('Offer sync coverage', () => {
  it('checks never-checked offers first, then the least recently checked', async () => {
    const checked = recordScrapes();
    await scraperService.syncOffers({ merchantId });
    expect(checked).toEqual([
      offerIds.never,
      offerIds.oldest,
      offerIds.old,
      offerIds.recent,
    ]);
  });

  it('spends a limited run on the offers waiting longest', async () => {
    const checked = recordScrapes();
    await scraperService.syncOffers({ merchantId }, { limit: 2 });
    expect(checked).toEqual([offerIds.never, offerIds.oldest]);
  });

  it('can skip offers that were checked recently', async () => {
    const checked = recordScrapes();
    await scraperService.syncOffers(
      { merchantId },
      { limit: null, checkedBefore: hoursAgo(6) }
    );
    expect(checked).toEqual([offerIds.never, offerIds.oldest, offerIds.old]);
  });

  it('refuses a second full sync, but still allows one store', async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    const scrape = vi
      .spyOn(scraperService, 'scrapeSingleOffer')
      .mockImplementation(async (id) => {
        await gate;
        return { offerId: id, status: 'FAILED', error: 'stub' };
      });

    const first = scraperService.syncOffers({}, { limit: 1 });
    await vi.waitFor(() => expect(scrape).toHaveBeenCalled());

    await expect(scraperService.syncOffers()).rejects.toMatchObject({
      statusCode: 409,
    });
    const oneStore = scraperService.syncOffers({ merchantId }, { limit: 1 });

    release();
    await expect(first).resolves.toMatchObject({ total: 1 });
    await expect(oneStore).resolves.toMatchObject({ total: 1 });
    expect(scraperService.isFullSyncRunning()).toBe(false);
  });

  it('carries on when an offer is deleted while its page loads', async () => {
    const id = offerIds.recent!;
    vi.mocked(safeFetchExternal).mockImplementationOnce(async () => {
      await prisma.merchantOffer.delete({ where: { id } });
      return new Response('<p class="price"></p>', { status: 200 });
    });
    await expect(scraperService.scrapeSingleOffer(id)).resolves.toMatchObject({
      status: 'FAILED',
    });
  });
});

describe('Scheduled sync', () => {
  it('checks every offer older than 6 hours, every 15 minutes, without overlapping', async () => {
    vi.useFakeTimers();
    const sync = vi.spyOn(scraperService, 'syncOffers').mockResolvedValue({
      total: 0,
      updated: 0,
      skippedManualOverride: 0,
      blocked: 0,
      failed: 0,
    });
    const running = vi
      .spyOn(scraperService, 'isFullSyncRunning')
      .mockReturnValue(false);

    startOfferScrapeScheduler();
    expect(sync).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(15 * 60 * 1000);
    expect(sync).toHaveBeenCalledTimes(1);
    expect(sync).toHaveBeenCalledWith(
      {},
      { limit: null, checkedBefore: hoursAgo(6) }
    );

    running.mockReturnValue(true);
    await vi.advanceTimersByTimeAsync(15 * 60 * 1000);
    expect(sync).toHaveBeenCalledTimes(1);
  });
});

describe('Bulk discovery coverage', () => {
  it('visits every active product and survives one failing', async () => {
    const seeded = await prisma.product.findMany({
      where: { isActive: true, createdAt: { lt: hoursAgo(0) } },
      select: { id: true },
    });
    expect(seeded.length).toBeGreaterThan(15);

    vi.spyOn(console, 'error').mockImplementation(() => {});
    const visited: string[] = [];
    vi.spyOn(discoveryService, 'discoverForProduct').mockImplementation(
      async (id) => {
        visited.push(id);
        if (visited.length === 1) throw new Error('stub failure');
        return {
          productId: id,
          productName: id,
          merchantsScanned: 1,
          discoveredCount: 1,
          inStockCount: 1,
          outOfStockCount: 0,
          removedCount: 0,
        };
      }
    );

    const res = await discoveryService.discover({ replaceGuessedOffers: false });
    expect(res).toMatchObject({
      productsFailed: 1,
      productsScanned: visited.length - 1,
    });

    // Other test files add and remove products while this runs
    const stillThere = await prisma.product.findMany({
      where: { id: { in: seeded.map((p) => p.id) }, isActive: true },
      select: { id: true },
    });
    expect(visited).toEqual(
      expect.arrayContaining(stillThere.map((p) => p.id))
    );
  });
});
