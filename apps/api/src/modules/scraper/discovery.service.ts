import * as cheerio from 'cheerio';
import { Prisma } from '@prisma/client';
import type {
  MerchantScrapeConfig,
  MerchantStockStatus,
  TriggerDiscoveryInput,
} from '@ibuildit/shared';
import { prisma } from '../../config/prisma.js';
import {
  isSameSiteHost,
  readResponseJsonWithLimit,
  readResponseTextWithLimit,
  safeFetchExternal,
} from '../../utils/safeFetch.js';
import { recomputeProductOfferSummary } from '../merchants/merchants.service.js';
import {
  buildSearchQuery,
  isProductMatch,
  rankMatches,
  type ProductTarget,
} from './productMatching.js';
import {
  extractOfferFromHtml,
  PAGE_HEADERS,
  parseMoroccanPrice,
} from './scraper.service.js';

const API_HEADERS = { ...PAGE_HEADERS, Accept: 'application/json' };

interface DiscoveredOffer {
  productUrl: string;
  priceMad: number | null;
  originalPriceMad: number | null;
  stockStatus: MerchantStockStatus;
}

export interface CatalogEntry {
  title: string;
  productUrl: string;
  priceMad: number | null;
  originalPriceMad: number | null;
  stockStatus: MerchantStockStatus;
  sku?: string;
  mpn?: string;
  ean?: string;
  needsDetailScrape?: boolean;
}

const MAX_WOO_CATALOG_PAGES = 15;
const WOO_PAGE_SIZE = 100;

/** WooCommerce sends names as HTML ("&#8211;" for a dash). */
function decodeEntities(value: string): string {
  return value.includes('&') ? cheerio.load(value).text() : value;
}

function parseWooProductItem(item: unknown): CatalogEntry | null {
  if (!item || typeof item !== 'object') return null;
  const p = item as {
    name?: string;
    permalink?: string;
    sku?: string;
    is_in_stock?: boolean;
    prices?: {
      price?: string;
      regular_price?: string;
      currency_minor_unit?: number;
    };
  };

  if (!p.name || !p.permalink) return null;

  const minorUnit = p.prices?.currency_minor_unit ?? 2;
  const divisor = Math.pow(10, minorUnit);

  const rawPrice = p.prices?.price ? Number(p.prices.price) / divisor : null;
  const rawRegular = p.prices?.regular_price
    ? Number(p.prices.regular_price) / divisor
    : null;

  const priceMad =
    rawPrice && Number.isFinite(rawPrice) && rawPrice > 0
      ? Math.round(rawPrice * 100) / 100
      : null;

  const originalPriceMad =
    rawRegular && priceMad && rawRegular > priceMad
      ? Math.round(rawRegular * 100) / 100
      : null;

  const stockStatus: MerchantStockStatus =
    p.is_in_stock === false ? 'OUT_OF_STOCK' : 'IN_STOCK';

  return {
    title: decodeEntities(p.name),
    productUrl: p.permalink,
    priceMad: stockStatus === 'OUT_OF_STOCK' && !priceMad ? null : priceMad,
    originalPriceMad,
    stockStatus,
    sku: typeof p.sku === 'string' ? p.sku.trim() || undefined : undefined,
    needsDetailScrape: false,
  };
}

async function fetchWooStoreCatalog(
  baseUrl: string
): Promise<CatalogEntry[] | null> {
  const entries: CatalogEntry[] = [];

  for (let page = 1; page <= MAX_WOO_CATALOG_PAGES; page++) {
    try {
      const url = `${baseUrl}/wp-json/wc/store/v1/products?per_page=${WOO_PAGE_SIZE}&page=${page}`;
      const res = await safeFetchExternal(url, {
        headers: API_HEADERS,
        timeoutMs: 8_000,
        allowedBaseUrl: baseUrl,
      });
      if (!res.ok) {
        return page === 1 ? null : entries;
      }

      const json = await readResponseJsonWithLimit<unknown>(res);
      if (!Array.isArray(json)) {
        return page === 1 ? null : entries;
      }

      for (const item of json) {
        const parsed = parseWooProductItem(item);
        if (parsed && isSameSiteHost(parsed.productUrl, baseUrl)) {
          entries.push(parsed);
        }
      }

      if (json.length < WOO_PAGE_SIZE) break;
    } catch {
      return page === 1 ? null : entries;
    }
  }

  return entries.length > 0 ? entries : null;
}

export function parseSitemapLocs(xml: string): string[] {
  const locs: string[] = [];
  const regex = /<loc>\s*(?:<!\[CDATA\[)?(https?:\/\/[^<\]]+)(?:\]\]>)?\s*<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    if (match[1]) locs.push(match[1].trim());
  }
  return locs;
}

function isLikelyProductUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (
    lower.endsWith('.xml') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.pdf')
  ) {
    return false;
  }
  const excludedSegments = [
    '/product-category/',
    '/categorie/',
    '/category/',
    '/tag/',
    '/etiquette-produit/',
    '/brand/',
    '/marque/',
    '/wp-content/',
  ];
  return !excludedSegments.some((seg) => lower.includes(seg));
}

function slugToTitle(url: string): string {
  try {
    const pathname = new URL(url).pathname.replace(/\/+$/, '');
    const lastSegment = pathname.split('/').pop() ?? '';
    return lastSegment
      .replace(/\.html?$/i, '')
      .replace(/^\d+-/, '')
      .replace(/[-_]+/g, ' ')
      .trim();
  } catch {
    return '';
  }
}

async function fetchSitemapCatalog(
  baseUrl: string
): Promise<CatalogEntry[] | null> {
  const candidateSitemaps = [
    `${baseUrl}/product-sitemap.xml`,
    `${baseUrl}/sitemap_products_1.xml`,
    `${baseUrl}/sitemap.xml`,
  ];

  const productUrls = new Set<string>();

  for (const sitemapUrl of candidateSitemaps) {
    try {
      const res = await safeFetchExternal(sitemapUrl, {
        headers: PAGE_HEADERS,
        timeoutMs: 8_000,
        allowedBaseUrl: baseUrl,
      });
      if (!res.ok) continue;

      const xml = await readResponseTextWithLimit(res);
      const locs = parseSitemapLocs(xml);
      if (locs.length === 0) continue;

      const childProductSitemaps = locs
        .filter(
          (u) =>
            u.toLowerCase().endsWith('.xml') &&
            /product|produit/i.test(u) &&
            isSameSiteHost(u, baseUrl)
        )
        .slice(0, 3);

      if (childProductSitemaps.length > 0) {
        for (const childUrl of childProductSitemaps) {
          try {
            const childRes = await safeFetchExternal(childUrl, {
              headers: PAGE_HEADERS,
              timeoutMs: 8_000,
              allowedBaseUrl: baseUrl,
            });
            if (!childRes.ok) continue;
            const childXml = await readResponseTextWithLimit(childRes);
            for (const u of parseSitemapLocs(childXml)) {
              if (isSameSiteHost(u, baseUrl) && isLikelyProductUrl(u)) {
                productUrls.add(u);
              }
            }
          } catch {
            // Ignore failed child sitemap
          }
        }
      } else {
        for (const u of locs) {
          if (isSameSiteHost(u, baseUrl) && isLikelyProductUrl(u)) {
            productUrls.add(u);
          }
        }
      }

      if (productUrls.size > 0) break;
    } catch {
      // Try next sitemap URL
    }
  }

  if (productUrls.size === 0) return null;

  const entries: CatalogEntry[] = [];
  for (const productUrl of productUrls) {
    const title = slugToTitle(productUrl);
    if (!title) continue;
    entries.push({
      title,
      productUrl,
      priceMad: null,
      originalPriceMad: null,
      stockStatus: 'IN_STOCK',
      needsDetailScrape: true,
    });
  }

  return entries.length > 0 ? entries : null;
}

async function fetchMerchantCatalog(
  baseUrl: string
): Promise<CatalogEntry[] | null> {
  return (
    (await fetchWooStoreCatalog(baseUrl)) ??
    (await fetchSitemapCatalog(baseUrl))
  );
}

interface Listing {
  title: string;
  productUrl: string;
  /** Price shown on the search results, used when the page has none. */
  fallbackPrice?: number | null;
}

/** Listings to open per store before giving up on finding one in stock. */
const MAX_DETAIL_PAGES = 3;

/**
 * Opens a product page and reads its offer. Returns null when the page sells
 * another product, or when neither price nor stock can be read: an unreadable
 * page says nothing about availability.
 */
async function readProductPage(
  listing: Listing,
  target: ProductTarget,
  baseUrl: string,
  config?: MerchantScrapeConfig
): Promise<DiscoveredOffer | null> {
  try {
    const res = await safeFetchExternal(listing.productUrl, {
      headers: PAGE_HEADERS,
      timeoutMs: 8_000,
      allowedBaseUrl: baseUrl,
    });
    if (!res.ok) return null;

    const extracted = extractOfferFromHtml(
      await readResponseTextWithLimit(res),
      config
    );
    // The page title is more complete than the link that led here
    if (
      !isProductMatch(target, {
        title: extracted.title ?? listing.title,
        ...extracted.identifiers,
      })
    ) {
      return null;
    }

    const priceMad = extracted.priceMad ?? listing.fallbackPrice ?? null;
    const stockStatus =
      extracted.stockStatus ?? (priceMad !== null ? 'IN_STOCK' : null);
    if (stockStatus === null) return null;
    if (priceMad === null && stockStatus !== 'OUT_OF_STOCK') return null;

    return {
      productUrl: listing.productUrl,
      priceMad,
      originalPriceMad: null,
      stockStatus,
    };
  } catch {
    return null;
  }
}

/** Opens the best listings in order until one is in stock, else keeps the best readable one. */
async function readBestListing(
  listings: Listing[],
  target: ProductTarget,
  baseUrl: string,
  config?: MerchantScrapeConfig
): Promise<DiscoveredOffer | null> {
  let best: DiscoveredOffer | null = null;
  for (const listing of listings.slice(0, MAX_DETAIL_PAGES)) {
    const offer = await readProductPage(listing, target, baseUrl, config);
    if (offer && offer.stockStatus !== 'OUT_OF_STOCK') return offer;
    best ??= offer;
  }
  return best;
}

async function matchFromCatalog(
  catalog: CatalogEntry[],
  target: ProductTarget,
  baseUrl: string,
  config?: MerchantScrapeConfig
): Promise<DiscoveredOffer | null> {
  const matches = rankMatches(target, catalog);
  const best = matches[0];
  if (!best) return null;
  if (best.needsDetailScrape) {
    return readBestListing(matches, target, baseUrl, config);
  }

  return {
    productUrl: best.productUrl,
    priceMad: best.priceMad,
    originalPriceMad: best.originalPriceMad,
    stockStatus: best.stockStatus,
  };
}

async function tryHtmlSearchAndScrape(
  baseUrl: string,
  query: string,
  target: ProductTarget,
  config?: MerchantScrapeConfig
): Promise<DiscoveredOffer | null> {
  const searchUrls = [
    `${baseUrl}/?s=${encodeURIComponent(query)}&post_type=product`,
    `${baseUrl}/recherche?controller=search&s=${encodeURIComponent(query)}`,
  ];

  for (const searchUrl of searchUrls) {
    try {
      const res = await safeFetchExternal(searchUrl, {
        headers: PAGE_HEADERS,
        timeoutMs: 8_000,
        allowedBaseUrl: baseUrl,
      });
      if (!res.ok) continue;

      const html = await readResponseTextWithLimit(res);
      const $ = cheerio.load(html);

      const candidates: Listing[] = [];

      // WooCommerce & PrestaShop product card selectors
      const cardSelectors = [
        'li.product',
        '.product-small',
        '.product-grid-item',
        '.product-miniature',
        '.js-product-miniature',
        'article.product-miniature',
      ];

      for (const cardSel of cardSelectors) {
        $(cardSel).each((_i, el) => {
          const titleEl = $(el)
            .find(
              '.woocommerce-loop-product__title, .product-title a, .name a, h2 a, h3 a, h2, h3'
            )
            .first();
          const linkEl = $(el).find('a[href]').first();
          const title = titleEl.text().trim() || linkEl.attr('title')?.trim() || '';
          const href = linkEl.attr('href')?.trim() || '';
          const cardPriceText = $(el)
            .find('.price, .product-price-and-shipping, .current-price-value')
            .first()
            .text()
            .trim();

          if (
            title &&
            href &&
            href.startsWith('http') &&
            isSameSiteHost(href, baseUrl) &&
            !href.includes('/product-category/') &&
            !href.includes('/categorie/')
          ) {
            candidates.push({
              title,
              productUrl: href,
              fallbackPrice: parseMoroccanPrice(cardPriceText),
            });
          }
        });
        if (candidates.length > 0) break;
      }

      const found = await readBestListing(
        rankMatches(target, candidates),
        target,
        baseUrl,
        config
      );
      if (found) return found;
    } catch {
      // Try next search URL pattern
    }
  }

  return null;
}

/** Same page, whatever the "www.", trailing slash or accents encoding. */
function pageKey(url: string): string {
  try {
    const { hostname, pathname, search } = new URL(url);
    const path = decodeURIComponent(pathname).replace(/\/+$/, '');
    return `${hostname.replace(/^www\./, '')}${path}${search}`.toLowerCase();
  } catch {
    return url;
  }
}

/**
 * True only when the store itself shows that a saved link sells another
 * product. A page that is blocked, gone or unreadable proves nothing.
 */
async function sellsAnotherProduct(
  productUrl: string,
  target: ProductTarget,
  baseUrl: string,
  catalog: CatalogEntry[] | null,
  config?: MerchantScrapeConfig
): Promise<boolean> {
  const key = pageKey(productUrl);
  // Sitemap titles are guessed from the address, so those pages are opened
  const listed = catalog?.find(
    (entry) => !entry.needsDetailScrape && pageKey(entry.productUrl) === key
  );
  if (listed) return !isProductMatch(target, listed);

  try {
    const res = await safeFetchExternal(productUrl, {
      headers: PAGE_HEADERS,
      timeoutMs: 8_000,
      allowedBaseUrl: baseUrl,
    });
    if (!res.ok) return false;

    const html = await readResponseTextWithLimit(res);
    const extracted = extractOfferFromHtml(html, config);
    // Without a heading and an offer this is not a product page (home page
    // after a redirect, "checking your browser" screen...)
    if (!extracted.title) return false;
    if (extracted.priceMad === null && extracted.stockStatus === null) return false;

    // Some themes put the store's name in the heading, so every name the page
    // gives itself has to disagree
    const $ = cheerio.load(html);
    const names = [
      extracted.title,
      $('meta[property="og:title"]').attr('content')?.trim(),
      $('head > title').first().text().trim(),
    ].filter((name): name is string => !!name);
    return !names.some((title) =>
      isProductMatch(target, { title, ...extracted.identifiers })
    );
  } catch {
    return false;
  }
}

export const discoveryService = {
  async discoverForProduct(
    productId: string,
    options?: {
      merchantId?: string;
      replaceGuessedOffers?: boolean;
      catalogCache?: Map<string, CatalogEntry[] | null>;
    }
  ) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        mpn: true,
        ean: true,
        brand: true,
        category: true,
      },
    });
    if (!product) {
      throw new Error('Product not found');
    }

    const merchants = await prisma.merchant.findMany({
      where: {
        isActive: true,
        ...(options?.merchantId ? { id: options.merchantId } : {}),
      },
      orderBy: { name: 'asc' },
    });

    const query = buildSearchQuery(product);
    const now = new Date();

    let discoveredCount = 0;
    let inStockCount = 0;
    let outOfStockCount = 0;
    let removedCount = 0;

    // Optionally clear old guessed seed offers (/produit/<slug>) or category links
    if (options?.replaceGuessedOffers) {
      await prisma.merchantOffer.deleteMany({
        where: {
          productId: product.id,
          ...(options.merchantId ? { merchantId: options.merchantId } : {}),
          isManualOverride: false,
          OR: [
            { productUrl: { endsWith: `/produit/${product.slug}` } },
            { productUrl: { contains: '/product-category/' } },
            { productUrl: { contains: '/categorie/' } },
          ],
        },
      });
    }

    // Check merchants in polite batches of 6
    const batchSize = 6;
    for (let i = 0; i < merchants.length; i += batchSize) {
      const batch = merchants.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (merchant) => {
          const baseUrl = merchant.websiteUrl.replace(/\/+$/, '');
          const config = (merchant.scrapeSelectorConfig ??
            undefined) as MerchantScrapeConfig;

          let catalog: CatalogEntry[] | null;
          if (options?.catalogCache?.has(merchant.id)) {
            catalog = options.catalogCache.get(merchant.id) ?? null;
          } else {
            catalog = await fetchMerchantCatalog(baseUrl);
            options?.catalogCache?.set(merchant.id, catalog);
          }

          const found =
            (catalog
              ? await matchFromCatalog(catalog, product, baseUrl, config)
              : null) ??
            (await tryHtmlSearchAndScrape(baseUrl, query, product, config));

          const existing = await prisma.merchantOffer.findUnique({
            where: {
              productId_merchantId: {
                productId: product.id,
                merchantId: merchant.id,
              },
            },
            select: {
              id: true,
              productUrl: true,
              isManualOverride: true,
              isActive: true,
            },
          });

          if (existing?.isManualOverride) return;

          if (!found) {
            // Hidden offers are not shown to customers and stay as the admin left them
            if (
              existing?.isActive &&
              (await sellsAnotherProduct(
                existing.productUrl,
                product,
                baseUrl,
                catalog,
                config
              ))
            ) {
              // Skipped if an admin changed the offer while its page was loading
              const { count } = await prisma.merchantOffer.deleteMany({
                where: {
                  id: existing.id,
                  productUrl: existing.productUrl,
                  isManualOverride: false,
                  isActive: true,
                },
              });
              if (count > 0) {
                removedCount += 1;
                console.log(
                  `[discovery] removed mismatched offer: "${product.name}" at ${merchant.name}: ${existing.productUrl}`
                );
              }
            }
            return;
          }

          await prisma.merchantOffer.upsert({
            where: {
              productId_merchantId: {
                productId: product.id,
                merchantId: merchant.id,
              },
            },
            create: {
              productId: product.id,
              merchantId: merchant.id,
              productUrl: found.productUrl,
              priceMad:
                found.priceMad !== null
                  ? new Prisma.Decimal(found.priceMad.toFixed(2))
                  : null,
              originalPriceMad:
                found.originalPriceMad !== null
                  ? new Prisma.Decimal(found.originalPriceMad.toFixed(2))
                  : null,
              stockStatus: found.stockStatus,
              isManualOverride: false,
              isActive: true,
              lastScrapedAt: now,
              scrapeStatus: 'OK',
              scrapeError: null,
            },
            update: {
              productUrl: found.productUrl,
              priceMad:
                found.priceMad !== null
                  ? new Prisma.Decimal(found.priceMad.toFixed(2))
                  : null,
              originalPriceMad:
                found.originalPriceMad !== null
                  ? new Prisma.Decimal(found.originalPriceMad.toFixed(2))
                  : null,
              stockStatus: found.stockStatus,
              lastScrapedAt: now,
              scrapeStatus: 'OK',
              scrapeError: null,
            },
          });

          discoveredCount += 1;
          if (found.stockStatus === 'OUT_OF_STOCK') {
            outOfStockCount += 1;
          } else {
            inStockCount += 1;
          }
        })
      );
    }

    await recomputeProductOfferSummary(product.id);

    return {
      productId: product.id,
      productName: product.name,
      merchantsScanned: merchants.length,
      discoveredCount,
      inStockCount,
      outOfStockCount,
      removedCount,
    };
  },

  async discover(input: TriggerDiscoveryInput) {
    if (input.productId) {
      return this.discoverForProduct(input.productId, {
        merchantId: input.merchantId,
        replaceGuessedOffers: input.replaceGuessedOffers,
      });
    }

    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
    });

    const catalogCache = new Map<string, CatalogEntry[] | null>();

    let totalDiscovered = 0;
    let totalRemoved = 0;
    let productsFailed = 0;
    for (const p of products) {
      try {
        const res = await this.discoverForProduct(p.id, {
          merchantId: input.merchantId,
          replaceGuessedOffers: input.replaceGuessedOffers,
          catalogCache,
        });
        totalDiscovered += res.discoveredCount;
        totalRemoved += res.removedCount;
      } catch (err) {
        // One bad product must not stop the rest of the catalog
        productsFailed += 1;
        console.error(`[discovery] "${p.name}" failed:`, err);
      }
    }

    return {
      productsScanned: products.length - productsFailed,
      productsFailed,
      totalDiscovered,
      totalRemoved,
    };
  },
};
