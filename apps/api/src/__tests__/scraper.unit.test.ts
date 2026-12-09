import { describe, expect, it } from 'vitest';
import {
  extractOfferFromHtml,
  parseMoroccanPrice,
} from '../modules/scraper/scraper.service.js';
import {
  isExactIdentifierMatch,
  isProductMatch,
  parseSitemapLocs,
} from '../modules/scraper/discovery.service.js';

describe('Moroccan Store Scraper Parser (MAD & Stock Availability)', () => {
  it('parses Moroccan Dirham price strings accurately', () => {
    expect(parseMoroccanPrice('4 290,00 DH')).toBe(4290);
    expect(parseMoroccanPrice('4,290.50 MAD')).toBe(4290.5);
    expect(parseMoroccanPrice('12.490,00 Dhs')).toBe(12490);
    expect(parseMoroccanPrice('3990')).toBe(3990);
    expect(parseMoroccanPrice('Rupture')).toBeNull();
  });

  it('extracts price and availability from Schema.org JSON-LD', () => {
    const html = `
      <html><head>
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": "AMD Ryzen 7 7800X3D",
            "offers": {
              "@type": "Offer",
              "price": "4290.00",
              "priceCurrency": "MAD",
              "availability": "https://schema.org/InStock"
            }
          }
        </script>
      </head><body></body></html>
    `;

    const result = extractOfferFromHtml(html);
    expect(result.source).toBe('JSON_LD');
    expect(result.priceMad).toBe(4290);
    expect(result.stockStatus).toBe('IN_STOCK');
  });

  it('falls back to WooCommerce / PrestaShop CSS selectors and French stock labels', () => {
    const html = `
      <html><body>
        <p class="price"><span class="woocommerce-Price-amount">8 490,00 DH</span></p>
        <p class="stock">Rupture de stock</p>
      </body></html>
    `;

    const result = extractOfferFromHtml(html, {
      useJsonLd: true,
      priceSelector: '.price .woocommerce-Price-amount',
      stockSelector: '.stock',
    });

    expect(result.source).toBe('CSS');
    expect(result.priceMad).toBe(8490);
    expect(result.stockStatus).toBe('OUT_OF_STOCK');
  });

  it('extracts MPN, SKU, and EAN/GTIN13 identifiers from Schema.org JSON-LD', () => {
    const html = `
      <html><head>
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": "Processeur AMD Ryzen 7 7800X3D",
            "mpn": "100-100000910WOF",
            "sku": "RYZEN-7800X3D",
            "gtin13": "0730143314930",
            "offers": {
              "@type": "Offer",
              "price": "4190",
              "availability": "https://schema.org/InStock"
            }
          }
        </script>
      </head><body></body></html>
    `;

    const result = extractOfferFromHtml(html);
    expect(result.priceMad).toBe(4190);
    expect(result.identifiers).toEqual({
      mpn: '100-100000910WOF',
      sku: 'RYZEN-7800X3D',
      ean: '0730143314930',
    });
  });

  it('matches products by MPN or EAN even when titles differ, while still excluding full PCs', () => {
    const target = {
      name: 'AMD Ryzen 7 7800X3D',
      sku: 'AMD-7800X3D',
      mpn: '100-100000910WOF',
      ean: '730143314930',
      category: 'CPU' as const,
    };

    expect(
      isExactIdentifierMatch(target, { mpn: '100100000910WOF' })
    ).toBe(true);
    expect(
      isExactIdentifierMatch(target, { ean: '0730143314930' })
    ).toBe(true);
    expect(
      isProductMatch(target, {
        title: 'Processeur AM5 Haut de Gamme',
        mpn: '100-100000910WOF',
      })
    ).toBe(true);
    expect(
      isProductMatch(target, {
        title: 'PC Gamer Ryzen 7 7800X3D RTX 4070',
        mpn: '100-100000910WOF',
      })
    ).toBe(false);
  });

  it('parses URLs from XML sitemaps including CDATA blocks', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <urlset>
        <url><loc>https://store.ma/produit/amd-ryzen-7-7800x3d/</loc></url>
        <url><loc><![CDATA[https://store.ma/produit/rtx-4070-super/]]></loc></url>
      </urlset>`;

    expect(parseSitemapLocs(xml)).toEqual([
      'https://store.ma/produit/amd-ryzen-7-7800x3d/',
      'https://store.ma/produit/rtx-4070-super/',
    ]);
  });
});
