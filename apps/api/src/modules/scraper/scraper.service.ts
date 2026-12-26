import * as cheerio from 'cheerio';
import { Prisma } from '@prisma/client';
import type {
  MerchantScrapeConfig,
  MerchantStockStatus,
  TriggerScrapeInput,
} from '@ibuildit/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middlewares/error.middleware.js';
import {
  readResponseTextWithLimit,
  safeFetchExternal,
} from '../../utils/safeFetch.js';
import { recomputeProductOfferSummary } from '../merchants/merchants.service.js';

/** Ask for HTML only: some stores answer an empty page when JSON is accepted. */
export const PAGE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fr-MA,fr;q=0.9,en;q=0.8',
};

/** Cards for other products shown on a product page (related, upsells, menus). */
const OTHER_PRODUCT_CARDS = [
  '.related',
  '.upsells',
  '.up-sells',
  '.cross-sells',
  '.product-grid-item',
  '.product-small',
  '.product-miniature',
  'li.product',
  '.wd-products-nav', // Previous/next product links
].join(', ');

/**
 * Normalizes Moroccan price strings such as:
 * - "4 290,00 DH" -> 4290
 * - "4,290.50 MAD" -> 4290.5
 * - "12.490,00 Dhs" -> 12490
 * - "3990" -> 3990
 */
export function parseMoroccanPrice(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) / 100 : null;
  }
  if (!raw || typeof raw !== 'string') return null;

  // Strip currency text & whitespace/nbsp
  const cleaned = raw
    .replace(/\u00a0/g, ' ')
    .replace(/MAD|DHS|DH|درهم/gi, '')
    .replace(/[^\d.,\s]/g, '')
    .trim();

  if (!cleaned) return null;

  // Remove spaces used as thousands separators
  let numericStr = cleaned.replace(/\s+/g, '');

  const hasComma = numericStr.includes(',');
  const hasDot = numericStr.includes('.');

  if (hasComma && hasDot) {
    // Whichever appears last is the decimal separator
    if (numericStr.lastIndexOf(',') > numericStr.lastIndexOf('.')) {
      numericStr = numericStr.replace(/\./g, '').replace(',', '.');
    } else {
      numericStr = numericStr.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = numericStr.split(',');
    // e.g. "4290,00" -> decimal; "4,290" -> thousands separator
    if (parts.length === 2 && parts[1]!.length <= 2) {
      numericStr = numericStr.replace(',', '.');
    } else {
      numericStr = numericStr.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = numericStr.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1]!.length === 3)) {
      numericStr = numericStr.replace(/\./g, '');
    }
  }

  const value = Number.parseFloat(numericStr);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

function mapSchemaOrgAvailability(raw: unknown): MerchantStockStatus | null {
  if (typeof raw !== 'string') return null;
  const val = raw.toLowerCase();
  if (val.includes('instock')) return 'IN_STOCK';
  if (val.includes('limitedavailability')) return 'LOW_STOCK';
  if (val.includes('preorder') || val.includes('backorder')) return 'PREORDER';
  if (val.includes('outofstock') || val.includes('soldout') || val.includes('discontinued')) {
    return 'OUT_OF_STOCK';
  }
  return null;
}

function extractStringField(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

/** Newer WooCommerce puts the price here, next to the crossed-out one. */
function priceFromSpecification(raw: unknown): unknown {
  const specs = (Array.isArray(raw) ? raw : [raw]).filter(
    (s): s is Record<string, unknown> => !!s && typeof s === 'object'
  );
  const current = specs.find(
    (s) => !/ListPrice|Strikethrough/i.test(String(s.priceType ?? ''))
  );
  return (current ?? specs[0])?.price;
}

export interface ExtractedIdentifiers {
  mpn?: string;
  sku?: string;
  ean?: string;
}

function findProductOfferInJsonLd(node: unknown): {
  priceMad: number | null;
  stockStatus: MerchantStockStatus | null;
  identifiers?: ExtractedIdentifiers;
} | null {
  if (!node || typeof node !== 'object') return null;

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findProductOfferInJsonLd(item);
      if (
        found &&
        (found.priceMad !== null ||
          found.stockStatus !== null ||
          found.identifiers !== undefined)
      ) {
        return found;
      }
    }
    return null;
  }

  const obj = node as Record<string, unknown>;
  if (obj['@graph']) {
    const fromGraph = findProductOfferInJsonLd(obj['@graph']);
    if (fromGraph) return fromGraph;
  }

  const type = obj['@type'];
  const isProduct =
    type === 'Product' ||
    (Array.isArray(type) && type.includes('Product'));

  if (isProduct) {
    const mpn = extractStringField(obj.mpn);
    const sku = extractStringField(obj.sku);
    const ean =
      extractStringField(obj.gtin13) ??
      extractStringField(obj.gtin) ??
      extractStringField(obj.ean) ??
      extractStringField(obj.gtin12) ??
      extractStringField(obj.gtin8);

    const identifiers: ExtractedIdentifiers | undefined =
      mpn || sku || ean ? { mpn, sku, ean } : undefined;

    if (obj.offers) {
      const offerList = Array.isArray(obj.offers) ? obj.offers : [obj.offers];
      for (const offer of offerList) {
        if (!offer || typeof offer !== 'object') continue;
        const o = offer as Record<string, unknown>;
        const priceMad = parseMoroccanPrice(
          (o.price ?? o.lowPrice ?? priceFromSpecification(o.priceSpecification)) as
            | string
            | number
            | undefined
        );
        const stockStatus = mapSchemaOrgAvailability(o.availability);
        if (priceMad !== null || stockStatus !== null || identifiers) {
          return { priceMad, stockStatus, identifiers };
        }
      }
    }

    if (identifiers) {
      return { priceMad: null, stockStatus: null, identifiers };
    }
  }

  return null;
}

export interface ExtractedOfferData {
  priceMad: number | null;
  stockStatus: MerchantStockStatus | null;
  source: 'JSON_LD' | 'CSS' | 'NONE';
  /** The page's own product title, when it has one. */
  title?: string;
  identifiers?: ExtractedIdentifiers;
}

export function extractOfferFromHtml(
  html: string,
  config?: MerchantScrapeConfig
): ExtractedOfferData {
  const $ = cheerio.load(html);
  const useJsonLd = config?.useJsonLd !== false;

  let priceMad: number | null = null;
  let stockStatus: MerchantStockStatus | null = null;
  let source: 'JSON_LD' | 'CSS' | 'NONE' = 'NONE';
  let identifiers: ExtractedIdentifiers | undefined;

  // First match that belongs to this page's own product
  const firstOwn = (selector: string) =>
    $(selector)
      .filter((_i, el) => $(el).closest(OTHER_PRODUCT_CARDS).length === 0)
      .first();

  // 1. JSON-LD Schema.org Product extraction (most reliable across WooCommerce & PrestaShop)
  if (useJsonLd) {
    $('script[type="application/ld+json"]').each((_idx, el) => {
      if (priceMad !== null && stockStatus !== null && identifiers) return;
      const rawJson = $(el).contents().text().trim();
      if (!rawJson) return;
      try {
        const parsed = JSON.parse(rawJson);
        const found = findProductOfferInJsonLd(parsed);
        if (found) {
          if (priceMad === null && found.priceMad !== null) {
            priceMad = found.priceMad;
            source = 'JSON_LD';
          }
          if (stockStatus === null && found.stockStatus !== null) {
            stockStatus = found.stockStatus;
          }
          if (!identifiers && found.identifiers) {
            identifiers = found.identifiers;
          }
        }
      } catch {
        // Ignore malformed JSON-LD blocks
      }
    });
  }

  // 2. CSS Selector Fallback for price
  if (priceMad === null) {
    const metaPrice = 'meta[property="product:price:amount"]';
    const priceSelectors = [
      // The page's own price tag cannot be confused with another product's, so
      // it goes first unless this store's structured data is switched off
      ...(useJsonLd ? [metaPrice] : []),
      ...(config?.priceSelector ? [config.priceSelector] : []),
      metaPrice,
      '[itemprop="price"]',
      '.price ins .woocommerce-Price-amount',
      '.price .woocommerce-Price-amount',
      '.current-price-value',
    ];

    for (const selector of priceSelectors) {
      const el = firstOwn(selector);
      if (!el.length) continue;
      const raw = el.attr('content') ?? el.text();
      const parsed = parseMoroccanPrice(raw);
      if (parsed !== null) {
        priceMad = parsed;
        if (source === 'NONE') source = 'CSS';
        break;
      }
    }
  }

  // 3. CSS Selector Fallback for stock availability
  if (stockStatus === null) {
    const stockSelectors = [
      ...(config?.stockSelector ? [config.stockSelector] : []),
      '.stock',
      '#product-availability',
      '.product-availability',
    ];

    const outKeywords = (
      config?.outOfStockKeywords ?? [
        'rupture',
        'out of stock',
        'indisponible',
        'épuisé',
        'epuise',
      ]
    ).map((k) => k.toLowerCase());

    const inKeywords = (
      config?.inStockKeywords ?? ['en stock', 'in stock', 'disponible']
    ).map((k) => k.toLowerCase());

    for (const selector of stockSelectors) {
      const text = firstOwn(selector).text().trim().toLowerCase();
      if (!text) continue;
      if (outKeywords.some((k) => text.includes(k))) {
        stockStatus = 'OUT_OF_STOCK';
        break;
      }
      if (text.includes('précommande') || text.includes('pre-order')) {
        stockStatus = 'PREORDER';
        break;
      }
      if (inKeywords.some((k) => text.includes(k))) {
        stockStatus = 'IN_STOCK';
        break;
      }
    }
  }

  const title = ['.product_title', 'h1[itemprop="name"]', 'h1']
    .map((selector) => firstOwn(selector).text().replace(/\s+/g, ' ').trim())
    .find((text) => text.length > 0);

  return {
    priceMad,
    stockStatus,
    source,
    ...(title ? { title } : {}),
    ...(identifiers ? { identifiers } : {}),
  };
}

/** Most offers a single admin-triggered sync will check. */
export const MANUAL_SYNC_LIMIT = 250;

let fullSyncRunning = false;

export const scraperService = {
  /** True while a sync across all stores is in progress. */
  isFullSyncRunning() {
    return fullSyncRunning;
  },

  async scrapeSingleOffer(offerId: string) {
    const offer = await prisma.merchantOffer.findUnique({
      where: { id: offerId },
      include: { merchant: true },
    });

    if (!offer) {
      return { offerId, status: 'FAILED' as const, error: 'Offer not found' };
    }

    const now = new Date();
    const config = (offer.merchant.scrapeSelectorConfig ??
      undefined) as MerchantScrapeConfig;

    try {
      const response = await safeFetchExternal(offer.productUrl, {
        headers: PAGE_HEADERS,
        timeoutMs: 10_000,
      });

      if (response.status === 403 || response.status === 429 || response.status === 503) {
        const errText = `HTTP ${response.status} (store bot protection / rate limit)`;
        await prisma.merchantOffer.update({
          where: { id: offer.id },
          data: {
            lastScrapedAt: now,
            scrapeStatus: 'BLOCKED',
            scrapeError: errText,
          },
        });
        return { offerId: offer.id, status: 'BLOCKED' as const, error: errText };
      }

      if (!response.ok) {
        const errText = `HTTP ${response.status} while fetching product page`;
        await prisma.merchantOffer.update({
          where: { id: offer.id },
          data: {
            lastScrapedAt: now,
            scrapeStatus: 'FAILED',
            scrapeError: errText,
          },
        });
        return { offerId: offer.id, status: 'FAILED' as const, error: errText };
      }

      const html = await readResponseTextWithLimit(response);
      const extracted = extractOfferFromHtml(html, config);

      if (extracted.priceMad === null && extracted.stockStatus === null) {
        const errText = 'Could not extract price or stock from page HTML';
        await prisma.merchantOffer.update({
          where: { id: offer.id },
          data: {
            lastScrapedAt: now,
            scrapeStatus: 'FAILED',
            scrapeError: errText,
          },
        });
        return { offerId: offer.id, status: 'FAILED' as const, error: errText };
      }

      if (offer.isManualOverride) {
        await prisma.merchantOffer.update({
          where: { id: offer.id },
          data: {
            lastScrapedAt: now,
            scrapeStatus: 'OK',
            scrapeError: null,
          },
        });
        return {
          offerId: offer.id,
          status: 'SKIPPED_MANUAL_OVERRIDE' as const,
          extracted,
        };
      }

      await prisma.merchantOffer.update({
        where: { id: offer.id },
        data: {
          ...(extracted.priceMad !== null
            ? { priceMad: new Prisma.Decimal(extracted.priceMad.toFixed(2)) }
            : {}),
          ...(extracted.stockStatus !== null
            ? { stockStatus: extracted.stockStatus }
            : {}),
          lastScrapedAt: now,
          scrapeStatus: 'OK',
          scrapeError: null,
        },
      });

      await recomputeProductOfferSummary(offer.productId);
      return { offerId: offer.id, status: 'UPDATED' as const, extracted };
    } catch (err) {
      const errText =
        err instanceof Error ? err.message : 'Network error during scrape';
      // updateMany: the offer may have been deleted while the page was loading,
      // and that must not abort the rest of the sync.
      await prisma.merchantOffer.updateMany({
        where: { id: offer.id },
        data: {
          lastScrapedAt: now,
          scrapeStatus: 'FAILED',
          scrapeError: errText.slice(0, 240),
        },
      });
      return { offerId: offer.id, status: 'FAILED' as const, error: errText };
    }
  },

  /**
   * Checks offers least recently checked first (never checked before all), so
   * repeated runs reach every offer even when there are more than `limit`.
   */
  async syncOffers(
    input: TriggerScrapeInput = {},
    options: {
      /** Maximum offers to check; null checks every matching offer. */
      limit?: number | null;
      /** Only check offers whose last check is older than this. */
      checkedBefore?: Date;
    } = {}
  ) {
    const isFullSync = !input.offerId && !input.merchantId;
    if (!isFullSync) return scraperService.runSync(input, options);

    if (fullSyncRunning) {
      throw new AppError(
        409,
        'A full store sync is already running. Try again once it finishes.',
        'SYNC_ALREADY_RUNNING'
      );
    }
    fullSyncRunning = true;
    try {
      return await scraperService.runSync(input, options);
    } finally {
      fullSyncRunning = false;
    }
  },

  async runSync(
    input: TriggerScrapeInput,
    options: { limit?: number | null; checkedBefore?: Date }
  ) {
    const limit =
      options.limit === undefined ? MANUAL_SYNC_LIMIT : options.limit;
    const offers = await prisma.merchantOffer.findMany({
      where: {
        isActive: true,
        merchant: { isActive: true },
        ...(input.offerId ? { id: input.offerId } : {}),
        ...(input.merchantId ? { merchantId: input.merchantId } : {}),
        ...(options.checkedBefore
          ? {
              OR: [
                { lastScrapedAt: null },
                { lastScrapedAt: { lt: options.checkedBefore } },
              ],
            }
          : {}),
      },
      select: { id: true },
      orderBy: [
        { lastScrapedAt: { sort: 'asc', nulls: 'first' } },
        { id: 'asc' },
      ],
      ...(limit !== null ? { take: limit } : {}),
    });

    let updated = 0;
    let skippedManualOverride = 0;
    let blocked = 0;
    let failed = 0;

    // Polite concurrency batch of 3 to avoid overwhelming Moroccan store servers
    const batchSize = 3;
    for (let i = 0; i < offers.length; i += batchSize) {
      const slice = offers.slice(i, i + batchSize);
      const results = await Promise.all(
        slice.map((o) => scraperService.scrapeSingleOffer(o.id))
      );
      for (const r of results) {
        if (r.status === 'UPDATED') updated += 1;
        else if (r.status === 'SKIPPED_MANUAL_OVERRIDE') skippedManualOverride += 1;
        else if (r.status === 'BLOCKED') blocked += 1;
        else failed += 1;
      }
    }

    return {
      total: offers.length,
      updated,
      skippedManualOverride,
      blocked,
      failed,
    };
  },
};
