import { describe, expect, it } from 'vitest';
import type { HardwareCategory } from '@ibuildit/shared';
import {
  buildSearchQuery,
  isProductMatch,
  rankMatches,
} from '../modules/scraper/productMatching.js';

const part = (name: string, brand: string, category: HardwareCategory) => ({
  name,
  brand,
  category,
  sku: 'TEST-ONLY',
});

const PARTS = {
  cpu: part('AMD Ryzen 7 7800X3D', 'AMD', 'CPU'),
  intel: part('Intel Core i7-14700K', 'Intel', 'CPU'),
  cooler: part('ARCTIC Liquid Freezer III 360', 'ARCTIC', 'CPU_COOLER'),
  board: part('MSI MAG B650 Tomahawk WiFi', 'MSI', 'MOTHERBOARD'),
  boardDdr4: part('MSI PRO B760-P WIFI DDR4', 'MSI', 'MOTHERBOARD'),
  boardAx: part('GIGABYTE B650M AORUS Elite AX', 'GIGABYTE', 'MOTHERBOARD'),
  ram: part('G.Skill Flare X5 32GB (2x16GB) DDR5-6000 CL30', 'G.Skill', 'RAM'),
  ramKit: part('Corsair Vengeance LPX 16GB (2x8GB) DDR4-3200 CL16', 'Corsair', 'RAM'),
  ssd: part('WD_BLACK SN850X 2TB PCIe 4.0 NVMe M.2 SSD', 'Western Digital', 'STORAGE'),
  gpu: part('ASUS Dual GeForce RTX 4070 Super EVO OC 12GB', 'ASUS', 'GPU'),
  gpuGaming: part('GIGABYTE GeForce RTX 4070 Ti Super Gaming OC 16GB', 'GIGABYTE', 'GPU'),
  gpuAmd: part('PowerColor Hellhound Radeon RX 7800 XT 16GB', 'PowerColor', 'GPU'),
  case: part('Fractal Design North (Charcoal Black / Walnut)', 'Fractal Design', 'CASE'),
  psu: part('Corsair RM750e (ATX 3.0) 750W 80+ Gold', 'Corsair', 'PSU'),
  psuShared: part('be quiet! Pure Power 12 M 1000W 80+ Gold ATX 3.0', 'be quiet!', 'PSU'),
};

// Titles below were copied from the stores' own catalogs, unless noted.
const SAME: Array<[keyof typeof PARTS, string]> = [
  ['cpu', 'AMD Ryzen 7 7800X3D (4.2 GHz / 5.0 GHz) TRAY'],
  ['cpu', 'amd ryzen 7 7800x3d 4 2 ghz 5 0 ghz tray'],
  ['cpu', 'AMD Ryzen 7 7800X3D 5GHz Processeur | 100-000000910'],
  ['intel', 'Processeur INTEL CORE i7 14700K (3.4 GHz – 5.6 GHz) BOX | Performances Optimales pour Gaming'],
  ['intel', 'Processeur Intel Core i7-14700K Up To 5.6GHz, 33Mb Cache | BX8071514700K'],
  ['board', 'MSI MAG B650 TOMAHAWK WIFI DDR5'],
  ['boardDdr4', 'MSI PRO B760-P WIFI DDR4 ATX Socket 1700'],
  ['boardAx', 'Gigabyte B650M AORUS ELITE AX WIFI'], // Written for this test
  ['ram', 'G.Skill Flare X5 32 Go (2x 16 Go) DDR5 6000 MHz CL30'],
  ['ramKit', 'Corsair Vengeance LPX 16Go (2x8Go) DDR4 3200MHz C16 XMP 2.0'],
  ['ssd', 'Western Digital 2TB SSD NVMe SN850X (Sans emballage)'],
  ['ssd', 'western digital ssd wd black sn850x 2 to tray'],
  ['gpu', 'asus dual geforce rtx 4070 super evo oc edition 12gb gddr6x'],
  ['gpuGaming', 'Gigabyte GeForce RTX 4070 Ti SUPER GAMING OC 16G'],
  ['gpuAmd', 'powercolor rx 7800xt hellhound 16 go ddr6'],
  ['case', 'fractal design north charcoal black tg dark'],
  ['psu', 'Corsair RM750e 80PLUS Gold ATX 3.0 PCIE 5.0'],
];

const DIFFERENT: Array<[keyof typeof PARTS, string, string]> = [
  ['cpu', 'Ryzen 7 7800X3D + B850 TOMAHAWK MAX + Corsair 32GB DDR5 Combo', 'combo'],
  ['cpu', 'Kit Upgrade PC AMD Ryzen 7 7800X3D + Gigabyte B650M GAMING PLUS WIFI + Corsair RM750e 750W Gold', 'upgrade kit'],
  ['cpu', 'PC Pro Zonetech Ryzen 7 7800X3D / 48GB DDR5 / 1TB SSD / RX 9060 XT 16GB', 'full PC'],
  ['cpu', 'r7 7800x3d rtx 5070ti 1tb ssd nvme 32gb ddr5', 'full PC'],
  ['intel', 'Intel Core i7-14700KF (3.4 GHz / 5.6 GHz) BOX', 'other suffix'],
  ['cooler', 'Corsair NAUTILUS 360 RS ARGB Liquid Refroidisseur | cw-9060093', 'other maker'],
  ['cooler', 'ASUS ROG Ryujin III 360 All-in-One Refroidisseur de CPU Liquide', 'other maker'],
  ['cooler', 'Arctic Liquid Freezer III Pro 360 A-RGB (Black)', 'Pro model'],
  ['cooler', 'arctic liquid freezer iii 280 a rgb noir', 'other size'],
  ['board', 'MSI PRO B650-S WIFI', 'other board'],
  ['board', 'ASUS TUF GAMING B650-PLUS WIFI – Carte Mère ATX AM5', 'other maker'],
  ['board', 'MSI MAG B650 TOMAHAWK WIFI | AMD B650 | AM5 | DDR5 | WI-FI 6E | 2.5G LAN | QUASI NEUF', 'used'],
  ['boardDdr4', 'MSI PRO B760-P WIFI', 'DDR5 twin'], // Written for this test
  ['boardAx', 'Gigabyte B650M AORUS ELITE', 'no Wi-Fi'],
  ['ram', 'kingston fury beast 32gb 2x16gb ddr5 6000 mhz cl30 kf560c30bbek2 32', 'other maker'],
  ['ram', 'g skill flare x5 series 32gb 2x 16gb ddr5 6000mhz cl36', 'other latency'],
  ['ramKit', 'corsair vengeance lpx 16go 1x16go ddr4 3200mhz cl16 cmk16gx4m1e3200c16', 'single stick'],
  ['ssd', 'wd black sn850x 1to', 'other size'],
  ['ssd', 'WD_BLACK SN850X SSD 2 To, SSD avec dissipateur thermique PCIe Gen 4.0 NVMe – Compatible PS5', 'heatsink model'],
  ['gpu', 'PNY GeForce RTX 4070 SUPER 12GB VERTO Dual Fan OC', 'other maker'],
  ['gpu', 'ASUS Dual GeForce RTX 4070 SUPER 12GB GDDR6X', 'not the EVO'],
  ['gpu', 'asus dual geforce rtx 4070 evo oc edition 12gb gddr6x', 'not the Super'],
  ['gpuGaming', 'Gigabyte GeForce RTX 4070 Ti SUPER WINDFORCE OC 16GB GDDR6X', 'other line'],
  ['case', 'Fractal Design Pop Silent TG (Black)', 'other case'],
  ['case', 'NZXT H6 Flow RGB Black : Boîtier PC ATX avec Flux d’Air Optimisé', 'other maker'],
  ['case', 'Fractal Design North XL Charcoal Black', 'XL model'], // Written for this test
  ['psu', 'Corsair RM750e 750W 80Plus Platinum ATX 2025', 'other rating'],
  ['psuShared', 'be quiet! Pure Power 12 M 850W 80+ Gold', 'other wattage'], // Written for this test
];

describe('Matching store titles to products', () => {
  it.each(SAME)('%s accepts "%s"', (key, title) => {
    expect(isProductMatch(PARTS[key], { title })).toBe(true);
  });

  it.each(DIFFERENT)('%s rejects "%s" (%s)', (key, title) => {
    expect(isProductMatch(PARTS[key], { title })).toBe(false);
  });

  it('works without a stored brand', () => {
    const { brand: _brand, ...cooler } = PARTS.cooler;
    expect(isProductMatch(cooler, { title: 'Arctic Liquid Freezer III 360' })).toBe(true);
    expect(isProductMatch(cooler, { title: 'ASUS ROG Ryuo III 360 ARGB' })).toBe(false);
  });

  it('searches stores for the model, not the marketing words', () => {
    expect(buildSearchQuery(PARTS.cpu)).toBe('7800x3d');
    expect(buildSearchQuery(PARTS.gpu)).toBe('ASUS dual 4070 super evo');
  });
});

describe('Choosing between several listings', () => {
  const listing = (title: string, priceMad: number | null, stockStatus = 'IN_STOCK') => ({
    title,
    priceMad,
    stockStatus,
  });

  it('takes the single part over combos listed before it', () => {
    const [best, ...rest] = rankMatches(PARTS.cpu, [
      listing('Ryzen 7 7800X3D + B850 TOMAHAWK MAX + Corsair 32GB DDR5 Combo', 12749),
      listing('AMD Ryzen 7 7800X3D (4.2 GHz / 5.0 GHz) TRAY', 3649),
    ]);
    expect(best?.priceMad).toBe(3649);
    expect(rest).toEqual([]);
  });

  it('prefers in stock, then the lowest price', () => {
    const ranked = rankMatches(PARTS.cpu, [
      listing('AMD Ryzen 7 7800X3D Tray', 3100, 'OUT_OF_STOCK'),
      listing('AMD Ryzen 7 7800X3D Box', 4199),
      listing('AMD Ryzen 7 7800X3D', 3190),
    ]);
    expect(ranked.map((r) => r.priceMad)).toEqual([3190, 4199, 3100]);
  });

  it('offers another colour only when ours is not listed', () => {
    const white = listing('Fractal Design North Chalk White TG Clear', 1500);
    const black = listing('Fractal Design North Charcoal Black TG Dark', 1700);
    expect(rankMatches(PARTS.case, [white, black])).toEqual([black]);
    expect(rankMatches(PARTS.case, [white])).toEqual([white]);
  });
});
