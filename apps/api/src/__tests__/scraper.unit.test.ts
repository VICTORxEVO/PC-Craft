import { describe, expect, it } from 'vitest';
import {
  extractOfferFromHtml,
  parseMoroccanPrice,
} from '../modules/scraper/scraper.service.js';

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
});
