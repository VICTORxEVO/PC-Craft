import * as cheerio from 'cheerio';
import { Prisma } from '@prisma/client';
import type {
  HardwareCategory,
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
import { extractOfferFromHtml, parseMoroccanPrice } from './scraper.service.js';

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'application/json, text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fr-MA,fr;q=0.9,en;q=0.8',
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const EXCLUDE_WHOLE_PC_WORDS = [
  'pc gamer',
  'pc portable',
  'laptop',
  'notebook',
  'ordinateur',
  'pack gamer',
  'setup complet',
  'boitier pc',
  'configuration',
  'config gamer',
  'unite centrale',
];

function buildSearchQuery(productName: string, category: HardwareCategory): string {
  // For CPUs, GPUs, and well-known models, shorter model queries yield much better search hits
  const cleaned = productName
    .replace(/\b(processor|gaming|graphics card|motherboard|power supply)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const words = cleaned.split(' ');
  if (category === 'CPU') {
    // e.g., "Intel Core i7-14700K" -> "14700K", "AMD Ryzen 7 7800X3D" -> "7800X3D"
    const modelToken = words.find((w) => /\d{4,5}[a-z0-9]*/i.test(w));
    if (modelToken) return modelToken;
  }

  return words.slice(0, 4).join(' ');
}

function isLikelyProductMatch(
  targetName: string,
  targetCategory: HardwareCategory,
  candidateTitle: string
): boolean {
  const normTarget = normalizeText(targetName);
  const normCandidate = normalizeText(candidateTitle);
  if (!normCandidate) return false;

  // Exclude full PC builds / laptops when searching for individual components
  if (targetCategory !== 'CASE') {
    for (const banned of EXCLUDE_WHOLE_PC_WORDS) {
      if (!normTarget.includes(banned) && normCandidate.includes(banned)) {
        return false;
      }
    }
  }

  // When searching for a non-GPU component (e.g. CPU), reject full-system titles mentioning RTX/GeForce/Radeon
  if (targetCategory !== 'GPU') {
    if (
      normCandidate.includes('rtx') ||
      normCandidate.includes('geforce') ||
      normCandidate.includes('radeon')
    ) {
      return false;
    }
  }

  const targetTokens = normTarget.split(' ').filter((t) => t.length >= 2);
  const candidateTokens = new Set(normCandidate.split(' '));

  // Every alphanumeric model token containing digits (e.g., "14700k", "7800x3d", "4070", "b650") must match exactly
  const modelTokens = targetTokens.filter((t) => /\d/.test(t) && t.length >= 3);
  for (const mt of modelTokens) {
    if (!candidateTokens.has(mt)) {
      return false;
    }
  }

  // Important variant qualifiers must match if present in target or candidate
  const variantQualifiers = ['super', 'ti', 'xt', 'xtx', 'x3d', 'kf', 'ks', 'sfx'];
  for (const q of variantQualifiers) {
    const inTarget = targetTokens.includes(q);
    const inCandidate = candidateTokens.has(q);
    if (inTarget !== inCandidate) {
      return false;
    }
  }

  // At least 2 meaningful tokens must overlap (or all tokens if target is short)
  const matchedCount = targetTokens.filter((t) => candidateTokens.has(t)).length;
  return matchedCount >= Math.min(2, targetTokens.length);
}

export interface ProductTarget {
  id: string;
  name: string;
  slug: string;
  sku: string;
  mpn?: string | null;
  ean?: string | null;
  category: HardwareCategory;
}

export interface CandidateIdentifiers {
  sku?: string;
  mpn?: string;
  ean?: string;
}

export function normalizeIdentifier(value?: string | null): string | null {
  if (!value) return null;
  const cleaned = value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return cleaned.length >= 5 ? cleaned : null;
}

export function normalizeEan(value?: string | null): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length >= 8 ? digits : null;
}

export function isExactIdentifierMatch(
  target: Pick<ProductTarget, 'sku' | 'mpn' | 'ean'>,
  candidate: CandidateIdentifiers
): boolean {
  const targetEan = normalizeEan(target.ean);
  const candidateEan = normalizeEan(candidate.ean);
  if (targetEan && candidateEan && targetEan === candidateEan) {
    return true;
  }

  const targetCodes = [
    normalizeIdentifier(target.mpn),
    normalizeIdentifier(target.sku),
  ].filter((v): v is string => v !== null);

  const candidateCodes = [
    normalizeIdentifier(candidate.mpn),
    normalizeIdentifier(candidate.sku),
  ].filter((v): v is string => v !== null);

  return targetCodes.some((tc) => candidateCodes.includes(tc));
}

export function isProductMatch(
  target: Pick<ProductTarget, 'name' | 'sku' | 'mpn' | 'ean' | 'category'>,
  candidate: CandidateIdentifiers & { title: string }
): boolean {
  const normCandidate = normalizeText(candidate.title);
  if (target.category !== 'CASE' && normCandidate) {
    const normTarget = normalizeText(target.name);
    for (const banned of EXCLUDE_WHOLE_PC_WORDS) {
      if (!normTarget.includes(banned) && normCandidate.includes(banned)) {
        return false;
      }
    }
  }

  if (isExactIdentifierMatch(target, candidate)) {
    return true;
  }

  return isLikelyProductMatch(target.name, target.category, candidate.title);
}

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
    title: p.name,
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
        headers: REQUEST_HEADERS,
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
        headers: REQUEST_HEADERS,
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
              headers: REQUEST_HEADERS,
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

async function matchFromCatalog(
  catalog: CatalogEntry[],
  target: ProductTarget,
  baseUrl: string,
  config?: MerchantScrapeConfig
): Promise<DiscoveredOffer | null> {
  const matched = catalog.find((entry) => isProductMatch(target, entry));
  if (!matched) return null;

  if (!matched.needsDetailScrape) {
    return {
      productUrl: matched.productUrl,
      priceMad: matched.priceMad,
      originalPriceMad: matched.originalPriceMad,
      stockStatus: matched.stockStatus,
    };
  }

  try {
    const pageRes = await safeFetchExternal(matched.productUrl, {
      headers: REQUEST_HEADERS,
      timeoutMs: 8_000,
      allowedBaseUrl: baseUrl,
    });
    if (!pageRes.ok) return null;

    const pageHtml = await readResponseTextWithLimit(pageRes);
    const extracted = extractOfferFromHtml(pageHtml, config);
    const stockStatus: MerchantStockStatus =
      extracted.stockStatus ?? (extracted.priceMad ? 'IN_STOCK' : 'OUT_OF_STOCK');

    if (extracted.priceMad === null && stockStatus !== 'OUT_OF_STOCK') {
      return null;
    }

    return {
      productUrl: matched.productUrl,
      priceMad: extracted.priceMad,
      originalPriceMad: null,
      stockStatus,
    };
  } catch {
    return null;
  }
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
        headers: REQUEST_HEADERS,
        timeoutMs: 8_000,
        allowedBaseUrl: baseUrl,
      });
      if (!res.ok) continue;

      const html = await readResponseTextWithLimit(res);
      const $ = cheerio.load(html);

      const candidates: Array<{ title: string; href: string; cardPriceText?: string }> = [];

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
            candidates.push({ title, href, cardPriceText });
          }
        });
        if (candidates.length > 0) break;
      }

      const matched = candidates.find((c) =>
        isLikelyProductMatch(target.name, target.category, c.title)
      );
      if (!matched) continue;

      // Fetch the actual product detail page for exact JSON-LD / CSS price & stock
      const pageRes = await safeFetchExternal(matched.href, {
        headers: REQUEST_HEADERS,
        timeoutMs: 8_000,
        allowedBaseUrl: baseUrl,
      });
      if (!pageRes.ok) continue;

      const pageHtml = await readResponseTextWithLimit(pageRes);
      const extracted = extractOfferFromHtml(pageHtml, config);
      if (
        extracted.identifiers &&
        !isProductMatch(target, {
          title: matched.title,
          ...extracted.identifiers,
        })
      ) {
        continue;
      }
      const fallbackPrice = parseMoroccanPrice(matched.cardPriceText);

      const priceMad = extracted.priceMad ?? fallbackPrice;
      const stockStatus: MerchantStockStatus =
        extracted.stockStatus ?? (priceMad ? 'IN_STOCK' : 'OUT_OF_STOCK');

      if (priceMad === null && stockStatus !== 'OUT_OF_STOCK') {
        continue;
      }

      return {
        productUrl: matched.href,
        priceMad,
        originalPriceMad: null,
        stockStatus,
      };
    } catch {
      // Try next search URL pattern
    }
  }

  return null;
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

    const query = buildSearchQuery(product.name, product.category);
    const now = new Date();

    let discoveredCount = 0;
    let inStockCount = 0;
    let outOfStockCount = 0;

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

          if (!found) return;

          const existing = await prisma.merchantOffer.findUnique({
            where: {
              productId_merchantId: {
                productId: product.id,
                merchantId: merchant.id,
              },
            },
            select: { isManualOverride: true },
          });

          if (existing?.isManualOverride) return;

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
    let productsFailed = 0;
    for (const p of products) {
      try {
        const res = await this.discoverForProduct(p.id, {
          merchantId: input.merchantId,
          replaceGuessedOffers: input.replaceGuessedOffers,
          catalogCache,
        });
        totalDiscovered += res.discoveredCount;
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
    };
  },
};
