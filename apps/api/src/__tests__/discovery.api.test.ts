import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../config/prisma.js';
import { discoveryService } from '../modules/scraper/discovery.service.js';
import { safeFetchExternal } from '../utils/safeFetch.js';

// Stores are played by `pages`; anything else answers 404.
vi.mock('../utils/safeFetch.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/safeFetch.js')>()),
  safeFetchExternal: vi.fn(),
}));

const tag = `disc-${Date.now()}`;
const SHOP = 'https://example.com';
let pages: Record<string, string> = {};
let productId = '';
let merchantId = '';

const sitemap = (...slugs: string[]) =>
  `<urlset>${slugs.map((s) => `<url><loc>${SHOP}/produit/${s}</loc></url>`).join('')}</urlset>`;

async function discover() {
  await discoveryService.discoverForProduct(productId, { merchantId });
  return prisma.merchantOffer.findUnique({
    where: { productId_merchantId: { productId, merchantId } },
  });
}

beforeAll(async () => {
  const merchant = await prisma.merchant.create({
    data: {
      name: tag,
      slug: tag,
      websiteUrl: SHOP,
      scrapeSelectorConfig: {
        useJsonLd: true,
        priceSelector: '.price .woocommerce-Price-amount',
      },
    },
  });
  merchantId = merchant.id;
  const product = await prisma.product.create({
    data: {
      name: 'AMD Ryzen 7 7800X3D',
      slug: tag,
      sku: tag,
      brand: 'AMD',
      category: 'CPU',
      description: 'Discovery test part',
      price: 4000,
      specs: {},
      isActive: false,
    },
  });
  productId = product.id;
});

beforeEach(async () => {
  await prisma.merchantOffer.deleteMany({ where: { merchantId } });
  vi.mocked(safeFetchExternal).mockReset();
  vi.mocked(safeFetchExternal).mockImplementation(async (url, options) => {
    const body = pages[String(url).replace(SHOP, '')];
    if (body === undefined) return new Response('', { status: 404 });
    // Like NextLevel PC: a product page is empty when JSON is accepted
    const accept = new Headers(options?.headers).get('accept') ?? '';
    const isEmpty = String(url).includes('/produit/') && accept.includes('json');
    return new Response(isEmpty ? '' : body, { status: 200 });
  });
});

afterAll(async () => {
  await prisma.product.deleteMany({ where: { id: productId } });
  await prisma.merchant.deleteMany({ where: { id: merchantId } });
  await prisma.$disconnect();
});

describe('Discovering an offer from a store page', () => {
  it('reads the page price, not the price of a PC advertised above it', async () => {
    pages = {
      '/product-sitemap.xml': sitemap('amd-ryzen-7-7800x3d-tray'),
      '/produit/amd-ryzen-7-7800x3d-tray': `
        <meta property="product:price:amount" content="3699.00">
        <div class="wd-product product-grid-item product">
          <span class="price"><span class="woocommerce-Price-amount">16.849,00 MAD</span></span>
          <p class="stock">Rupture de stock</p>
        </div>
        <h1 class="product_title">AMD Ryzen 7 7800X3D Tray Processeur AM5</h1>`,
    };
    const offer = await discover();
    expect(Number(offer?.priceMad)).toBe(3699);
    expect(offer?.stockStatus).toBe('IN_STOCK');
  });

  it('saves nothing when a page cannot be read, instead of "out of stock"', async () => {
    pages = {
      '/product-sitemap.xml': sitemap('amd-ryzen-7-7800x3d'),
      '/produit/amd-ryzen-7-7800x3d': '',
    };
    expect(await discover()).toBeNull();
  });

  it('drops a page whose own title shows a kit', async () => {
    pages = {
      '/product-sitemap.xml': sitemap('amd-ryzen-7-7800x3d'),
      '/produit/amd-ryzen-7-7800x3d': `
        <h1 class="product_title">AMD Ryzen 7 7800X3D + MSI B650 + 32GB DDR5</h1>
        <p class="price"><span class="woocommerce-Price-amount">9 990,00 DH</span></p>`,
    };
    expect(await discover()).toBeNull();
  });

  it('opens the next listing when the first is out of stock', async () => {
    const page = (price: string, stock: string) => `
      <h1 class="product_title">AMD Ryzen 7 7800X3D</h1>
      <p class="price"><span class="woocommerce-Price-amount">${price}</span></p>
      <p class="stock">${stock}</p>`;
    pages = {
      '/product-sitemap.xml': sitemap('amd-ryzen-7-7800x3d', 'amd-ryzen-7-7800x3d-tray'),
      '/produit/amd-ryzen-7-7800x3d': page('4 200,00 DH', 'Rupture de stock'),
      '/produit/amd-ryzen-7-7800x3d-tray': page('3 599,00 DH', 'En stock'),
    };
    const offer = await discover();
    expect(offer?.productUrl).toBe(`${SHOP}/produit/amd-ryzen-7-7800x3d-tray`);
    expect(Number(offer?.priceMad)).toBe(3599);
  });

  it('decodes titles from the WooCommerce catalog', async () => {
    pages = {
      '/wp-json/wc/store/v1/products?per_page=100&page=1': JSON.stringify([
        {
          name: 'AMD Ryzen 7 7800X3D &#8211; TRAY',
          permalink: `${SHOP}/produit/7800x3d`,
          is_in_stock: true,
          prices: { price: '364900', currency_minor_unit: 2 },
        },
      ]),
    };
    expect(Number((await discover())?.priceMad)).toBe(3649);
  });
});

describe('Removing saved offers for the wrong product', () => {
  const OLD = '/produit/ancienne-offre';
  const productPage = (heading: string, head = '') => `
    <head>${head}</head>
    <h1>${heading}</h1>
    <p class="price"><span class="woocommerce-Price-amount">9 990,00 DH</span></p>`;

  /** Saves an offer for OLD, runs discovery, and tells what became of it. */
  async function rediscover(
    stores: Record<string, string>,
    offer: { isManualOverride?: boolean; isActive?: boolean } = {}
  ) {
    pages = stores;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await prisma.merchantOffer.create({
      data: { productId, merchantId, productUrl: SHOP + OLD, priceMad: 9990, ...offer },
    });
    const { removedCount } = await discoveryService.discoverForProduct(productId, {
      merchantId,
    });
    const left = await prisma.merchantOffer.count({ where: { merchantId } });
    expect(removedCount).toBe(1 - left);
    return left === 1 ? 'kept' : 'removed';
  }

  it('removes an offer whose page sells something else', async () => {
    expect(
      await rediscover({ [OLD]: productPage('PC Gamer Ryzen 7 7800X3D RTX 4070') })
    ).toBe('removed');
  });

  it('removes an offer the store catalog lists as something else', async () => {
    expect(
      await rediscover({
        '/wp-json/wc/store/v1/products?per_page=100&page=1': JSON.stringify([
          {
            name: 'AMD Ryzen 5 7600X',
            permalink: `https://www.example.com${OLD}/`,
            is_in_stock: true,
            prices: { price: '249900', currency_minor_unit: 2 },
          },
        ]),
      })
    ).toBe('removed');
  });

  it.each([
    ['the page is gone or blocked', {}],
    ['the page is empty', { [OLD]: '' }],
    ['the page has no offer on it', { [OLD]: '<h1>Bienvenue chez Example</h1>' }],
    ['the page still sells our product', { [OLD]: productPage('AMD Ryzen 7 7800X3D') }],
    [
      'only the heading differs, because it holds the store name',
      {
        [OLD]: productPage(
          'Example Store',
          '<meta property="og:title" content="AMD Ryzen 7 7800X3D">'
        ),
      },
    ],
  ])('keeps the offer when %s', async (_case, stores) => {
    expect(await rediscover(stores as Record<string, string>)).toBe('kept');
  });

  it.each([
    ['locked', { isManualOverride: true }],
    ['hidden', { isActive: false }],
  ])('keeps an offer the admin %s', async (_case, offer) => {
    expect(
      await rediscover({ [OLD]: productPage('AMD Ryzen 5 7600X') }, offer)
    ).toBe('kept');
  });
});
