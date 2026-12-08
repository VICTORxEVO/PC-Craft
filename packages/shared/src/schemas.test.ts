import { describe, expect, it } from 'vitest';
import {
  BUILDER_SLOTS,
  CreateCodOrderInputSchema,
  CreateMerchantInputSchema,
  CreateProductInputSchema,
  HARDWARE_CATEGORIES,
  OrderQuoteInputSchema,
  ProductFilterQuerySchema,
  UpsertMerchantOfferInputSchema,
  isMultiSlotCategory,
  validateSpecsByCategory,
} from './index.js';

describe('@ibuildit/shared categories & spec schemas', () => {
  it('defines all 8 ordered PC builder slots and multi-slot rules', () => {
    expect(HARDWARE_CATEGORIES).toHaveLength(8);
    expect(BUILDER_SLOTS.map((s) => s.category)).toEqual([
      'CPU',
      'CPU_COOLER',
      'MOTHERBOARD',
      'RAM',
      'STORAGE',
      'GPU',
      'CASE',
      'PSU',
    ]);
    expect(isMultiSlotCategory('RAM')).toBe(true);
    expect(isMultiSlotCategory('STORAGE')).toBe(true);
    expect(isMultiSlotCategory('CPU')).toBe(false);
    expect(isMultiSlotCategory('GPU')).toBe(false);
  });

  it('validates CPU, Case (driveBays35), and PSU (atx3Ready) specs accurately', () => {
    const cpu = validateSpecsByCategory('CPU', {
      socket: 'AM5',
      cores: 8,
      threads: 16,
      baseClockGhz: 4.2,
      boostClockGhz: 5.0,
      l3CacheMb: 96,
      tdpWatts: 120,
      supportedMemoryTypes: ['DDR5'],
      integratedGraphics: true,
      includesCooler: false,
    });
    expect(cpu.socket).toBe('AM5');

    const pcCase = validateSpecsByCategory('CASE', {
      caseType: 'SFF',
      supportedFormFactors: ['MINI_ITX'],
      maxGpuLengthMm: 322,
      maxCpuCoolerHeightMm: 70,
      supportedRadiatorSizesMm: [240],
      driveBays35: 0,
      psuFormFactor: ['SFX'],
      includedFansCount: 2,
    });
    expect(pcCase.driveBays35).toBe(0);

    const psu = validateSpecsByCategory('PSU', {
      wattage: 850,
      efficiencyRating: '80+ Gold',
      modular: 'FULL',
      formFactor: 'ATX',
      atx3Ready: true,
    });
    expect(psu.atx3Ready).toBe(true);
  });

  it('enforces cooler radiator refinements and RAM totalCapacityGb math', () => {
    expect(() =>
      validateSpecsByCategory('CPU_COOLER', {
        coolerType: 'AIO',
        supportedSockets: ['AM5', 'LGA1700'],
        heightMm: 55,
        radiatorSizeMm: null, // Invalid for AIO
        maxTdpWatts: 250,
      })
    ).toThrow(/radiatorSizeMm/);

    expect(() =>
      validateSpecsByCategory('CPU_COOLER', {
        coolerType: 'AIR',
        supportedSockets: ['AM5'],
        heightMm: 158,
        radiatorSizeMm: 240, // Invalid for AIR
        maxTdpWatts: 220,
      })
    ).toThrow(/radiatorSizeMm/);

    expect(() =>
      validateSpecsByCategory('RAM', {
        memoryType: 'DDR5',
        speedMhz: 6000,
        modulesCount: 2,
        moduleCapacityGb: 16,
        totalCapacityGb: 64, // Should be 32
        casLatency: 'CL30',
        rgb: true,
      })
    ).toThrow(/totalCapacityGb/);
  });

  it('validates CreateProductInputSchema category specs and discountPrice < price', () => {
    const badDiscount = CreateProductInputSchema.safeParse({
      name: 'AMD Ryzen 7 7800X3D',
      sku: 'AMD-7800X3D',
      brand: 'AMD',
      category: 'CPU',
      description: '8-Core 16-Thread 3D V-Cache Gaming Processor',
      price: 399,
      discountPrice: 420,
      stock: 10,
      specs: {
        socket: 'AM5',
        cores: 8,
        threads: 16,
        baseClockGhz: 4.2,
        boostClockGhz: 5.0,
        l3CacheMb: 96,
        tdpWatts: 120,
        supportedMemoryTypes: ['DDR5'],
        integratedGraphics: true,
        includesCooler: false,
      },
    });
    expect(badDiscount.success).toBe(false);

    const mismatchedSpecs = CreateProductInputSchema.safeParse({
      name: 'Wrong Specs GPU',
      sku: 'GPU-WRONG',
      brand: 'NVIDIA',
      category: 'GPU',
      description: 'Graphics card with CPU specs attached by mistake',
      price: 599,
      stock: 5,
      specs: { socket: 'AM5' },
    });
    expect(mismatchedSpecs.success).toBe(false);
  });

  it('coerces ProductFilterQuerySchema booleans and comma-separated brands safely', () => {
    const parsed = ProductFilterQuerySchema.parse({
      category: 'PSU',
      brands: 'Corsair, Seasonic',
      inStock: 'false',
      atx3Ready: 'true',
      minWattage: '750',
      page: '2',
    });

    expect(parsed.brands).toEqual(['Corsair', 'Seasonic']);
    expect(parsed.inStock).toBe(false);
    expect(parsed.atx3Ready).toBe(true);
    expect(parsed.minWattage).toBe(750);
    expect(parsed.page).toBe(2);
  });

  it('validates OrderQuoteInputSchema and CreateCodOrderInputSchema payloads', () => {
    expect(OrderQuoteInputSchema.safeParse({ items: [], bundles: [] }).success).toBe(
      false
    );

    const validOrder = CreateCodOrderInputSchema.safeParse({
      items: [
        {
          productId: 'prod_cpu_1',
          quantity: 1,
          sourceLabel: 'Custom Build: Warm AM5',
        },
      ],
      bundles: [{ bundleId: 'bundle_1440p', quantity: 1 }],
      expectedTotalAmount: 1549.99,
      shipping: {
        recipientName: 'Sami Benali',
        phone: '+213555123456',
        guestEmail: 'sami@example.com',
        city: 'Algiers',
        streetAddress: '14 Rue Didouche Mourad',
        postalCode: '16000',
      },
    });
    expect(validOrder.success).toBe(true);
  });

  it('validates Moroccan Merchant and MerchantOffer schemas', () => {
    const merchant = CreateMerchantInputSchema.parse({
      name: 'SetupGame',
      websiteUrl: 'https://setupgame.ma',
      city: 'Casablanca',
    });
    expect(merchant.isActive).toBe(true);

    const offer = UpsertMerchantOfferInputSchema.parse({
      productId: 'prod_1',
      merchantId: 'merch_1',
      productUrl: 'https://setupgame.ma/produit/ryzen-7-7800x3d',
      priceMad: 4290,
      stockStatus: 'IN_STOCK',
    });
    expect(offer.priceMad).toBe(4290);
    expect(offer.isManualOverride).toBe(false);
  });
});
