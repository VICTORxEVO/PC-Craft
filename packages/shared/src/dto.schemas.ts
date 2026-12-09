import { z } from 'zod';
import { HardwareCategorySchema } from './categories.js';
import {
  CATEGORY_SPEC_SCHEMAS,
  CoolerTypeSchema,
  CpuSocketSchema,
  GpuChipsetBrandSchema,
  MemoryTypeSchema,
  MotherboardFormFactorSchema,
  StorageTypeSchema,
} from './specs.schemas.js';

// ============================================================================
// Shared Domain Enums & Query Coercion Helpers
// ============================================================================

export const UserRoleSchema = z.enum(['CUSTOMER', 'ADMIN']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const StorageProviderSchema = z.enum([
  'LOCAL',
  'SUPABASE',
  'EXTERNAL_URL',
]);
export type StorageProvider = z.infer<typeof StorageProviderSchema>;

export const MerchantStockStatusSchema = z.enum([
  'IN_STOCK',
  'LOW_STOCK',
  'OUT_OF_STOCK',
  'PREORDER',
]);
export type MerchantStockStatus = z.infer<typeof MerchantStockStatusSchema>;

export const ScrapeStatusSchema = z.enum(['NEVER', 'OK', 'FAILED', 'BLOCKED']);
export type ScrapeStatus = z.infer<typeof ScrapeStatusSchema>;

export const OrderStatusSchema = z.enum([
  'PENDING',
  'CONFIRMED',
  'PACKING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

/**
 * Safely parses `"true"`/`"1"` -> `true` and `"false"`/`"0"` -> `false`
 * (avoiding `z.coerce.boolean()` turning `"false"` into `true`).
 */
export const BooleanQueryParamSchema = z.preprocess((val) => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return val;
}, z.boolean());

export const StringArrayQueryParamSchema = z.preprocess((val) => {
  if (Array.isArray(val)) {
    return val
      .flatMap((item) => String(item).split(','))
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return undefined;
}, z.array(z.string().min(1)));

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

// ============================================================================
// Auth DTOs (/api/v1/auth)
// ============================================================================

export const RegisterInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  phone: z.string().trim().min(6).max(30).optional(),
});
export type RegisterInput = z.infer<typeof RegisterInputSchema>;

export const LoginInputSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'Password is required').max(128),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const UpdateProfileInputSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().min(6).max(30).nullable().optional(),
  city: z.string().trim().min(2).max(80).nullable().optional(),
  streetAddress: z.string().trim().min(4).max(200).nullable().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileInputSchema>;

// ============================================================================
// Media Upload DTOs (/api/v1/uploads)
// ============================================================================

export const UploadFolderSchema = z.enum(['products', 'bundles', 'builds']);
export type UploadFolder = z.infer<typeof UploadFolderSchema>;

export const MediaAssetSchema = z.object({
  url: z.string().min(1),
  storageProvider: StorageProviderSchema.default('EXTERNAL_URL'),
  storageKey: z.string().nullable().optional(),
  altText: z.string().max(160).nullable().optional(),
});
export type MediaAsset = z.infer<typeof MediaAssetSchema>;

// ============================================================================
// Product & Dynamic Spec Filter DTOs (/api/v1/products)
// ============================================================================

export const ProductImageInputSchema = z.object({
  url: z.string().min(1),
  storageProvider: StorageProviderSchema.default('EXTERNAL_URL'),
  storageKey: z.string().nullable().optional(),
  altText: z.string().max(160).nullable().optional(),
  isPrimary: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
});
export type ProductImageInput = z.infer<typeof ProductImageInputSchema>;

export const CreateProductInputSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case')
      .optional(),
    sku: z.string().trim().min(2).max(64),
    mpn: z.string().trim().min(2).max(64).nullable().optional(),
    ean: z.string().trim().min(8).max(32).nullable().optional(),
    brand: z.string().trim().min(1).max(64),
    category: HardwareCategorySchema,
    description: z.string().trim().min(10).max(5000),
    price: z.number().positive(),
    discountPrice: z.number().positive().nullable().optional(),
    stock: z.number().int().nonnegative().default(0),
    specs: z.record(z.unknown()),
    images: z.array(ProductImageInputSchema).default([]),
    isFeatured: z.boolean().default(false),
    isActive: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.discountPrice != null && data.discountPrice >= data.price) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountPrice'],
        message: 'discountPrice must be strictly lower than regular price',
      });
    }

    const specSchema = CATEGORY_SPEC_SCHEMAS[data.category];
    const parsedSpecs = specSchema.safeParse(data.specs);
    if (!parsedSpecs.success) {
      for (const issue of parsedSpecs.error.issues) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['specs', ...issue.path],
          message: issue.message,
        });
      }
    }
  });
export type CreateProductInput = z.infer<typeof CreateProductInputSchema>;

export const UpdateProductInputSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case')
      .optional(),
    sku: z.string().trim().min(2).max(64).optional(),
    mpn: z.string().trim().min(2).max(64).nullable().optional(),
    ean: z.string().trim().min(8).max(32).nullable().optional(),
    brand: z.string().trim().min(1).max(64).optional(),
    category: HardwareCategorySchema.optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    price: z.number().positive().optional(),
    discountPrice: z.number().positive().nullable().optional(),
    stock: z.number().int().nonnegative().optional(),
    specs: z.record(z.unknown()).optional(),
    images: z.array(ProductImageInputSchema).optional(),
    isFeatured: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.price != null &&
      data.discountPrice != null &&
      data.discountPrice >= data.price
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountPrice'],
        message: 'discountPrice must be strictly lower than regular price',
      });
    }

    if (data.category && data.specs) {
      const parsedSpecs = CATEGORY_SPEC_SCHEMAS[data.category].safeParse(
        data.specs
      );
      if (!parsedSpecs.success) {
        for (const issue of parsedSpecs.error.issues) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['specs', ...issue.path],
            message: issue.message,
          });
        }
      }
    }
  });
export type UpdateProductInput = z.infer<typeof UpdateProductInputSchema>;

export const ProductSortSchema = z.enum([
  'newest',
  'price_asc',
  'price_desc',
  'rating_desc',
  'name_asc',
]);
export type ProductSort = z.infer<typeof ProductSortSchema>;

export const ProductFilterQuerySchema = PaginationQuerySchema.extend({
  category: HardwareCategorySchema.optional(),
  q: z.string().trim().max(120).optional(),
  brands: StringArrayQueryParamSchema.optional(),
  merchantSlug: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  inStock: BooleanQueryParamSchema.optional(),
  isFeatured: BooleanQueryParamSchema.optional(),
  sort: ProductSortSchema.default('newest'),
  // Dynamic JSONB hardware spec filters
  socket: CpuSocketSchema.optional(),
  supportedSockets: CpuSocketSchema.optional(),
  memoryType: MemoryTypeSchema.optional(),
  formFactor: MotherboardFormFactorSchema.optional(),
  storageType: StorageTypeSchema.optional(),
  chipsetBrand: GpuChipsetBrandSchema.optional(),
  coolerType: CoolerTypeSchema.optional(),
  minVramGb: z.coerce.number().int().positive().optional(),
  minWattage: z.coerce.number().int().positive().optional(),
  maxLengthMm: z.coerce.number().positive().optional(),
  radiatorSizeMm: z.coerce.number().int().positive().optional(),
  atx3Ready: BooleanQueryParamSchema.optional(),
});
export type ProductFilterQuery = z.infer<typeof ProductFilterQuerySchema>;

// ============================================================================
// PC Builder & Community Showcase DTOs (/api/v1/builds)
// ============================================================================

export const BuildItemInputSchema = z.object({
  productId: z.string().trim().min(1),
  slotCategory: HardwareCategorySchema,
  quantity: z.number().int().min(1).max(4).default(1),
});
export type BuildItemInput = z.infer<typeof BuildItemInputSchema>;

export const ValidateBuildInputSchema = z.object({
  items: z.array(BuildItemInputSchema).min(1, 'Select at least one component'),
});
export type ValidateBuildInput = z.infer<typeof ValidateBuildInputSchema>;

export const SaveCustomBuildInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(2000).optional(),
  items: z.array(BuildItemInputSchema).min(1, 'Build must contain at least 1 part'),
  isPublic: z.boolean().default(false),
});
export type SaveCustomBuildInput = z.infer<typeof SaveCustomBuildInputSchema>;

export const UpdateCustomBuildInputSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  items: z.array(BuildItemInputSchema).min(1).optional(),
  isPublic: z.boolean().optional(),
  showcaseImages: z.array(MediaAssetSchema).max(3).optional(),
});
export type UpdateCustomBuildInput = z.infer<typeof UpdateCustomBuildInputSchema>;

export const CommunityBuildQuerySchema = PaginationQuerySchema.extend({
  q: z.string().trim().max(120).optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  sort: z
    .enum(['popular', 'newest', 'price_asc', 'price_desc'])
    .default('popular'),
});
export type CommunityBuildQuery = z.infer<typeof CommunityBuildQuerySchema>;

// ============================================================================
// Pre-Built Bundles DTOs (/api/v1/bundles)
// ============================================================================

export const CreateBundleInputSchema = z.object({
  name: z.string().trim().min(2).max(140),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case')
    .optional(),
  tagline: z.string().trim().min(4).max(200),
  description: z.string().trim().min(10).max(5000),
  targetTier: z.string().trim().min(2).max(60),
  bundlePrice: z.number().positive(),
  coverImageUrl: z.string().trim().min(1),
  imageProvider: StorageProviderSchema.default('EXTERNAL_URL'),
  imageStorageKey: z.string().nullable().optional(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  items: z
    .array(BuildItemInputSchema)
    .min(1, 'Bundle must include at least one hardware component'),
});
export type CreateBundleInput = z.infer<typeof CreateBundleInputSchema>;

export const UpdateBundleInputSchema = CreateBundleInputSchema.partial();
export type UpdateBundleInput = z.infer<typeof UpdateBundleInputSchema>;

// ============================================================================
// Reviews DTOs (/api/v1/products/:id/reviews)
// ============================================================================

export const CreateReviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(120),
  comment: z.string().trim().min(10).max(2500),
});
export type CreateReviewInput = z.infer<typeof CreateReviewInputSchema>;

// ============================================================================
// Live Cart Quote, Guest/User COD Orders & Admin Fulfillment DTOs
// ============================================================================

export const CartProductItemInputSchema = z.object({
  productId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(20),
  sourceLabel: z.string().trim().max(120).optional(),
});
export type CartProductItemInput = z.infer<typeof CartProductItemInputSchema>;

export const CartBundleItemInputSchema = z.object({
  bundleId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(10),
});
export type CartBundleItemInput = z.infer<typeof CartBundleItemInputSchema>;

export const OrderQuoteInputSchema = z
  .object({
    items: z.array(CartProductItemInputSchema).default([]),
    bundles: z.array(CartBundleItemInputSchema).default([]),
  })
  .refine((data) => data.items.length > 0 || data.bundles.length > 0, {
    message: 'Order must include at least one product or pre-built bundle',
  });
export type OrderQuoteInput = z.infer<typeof OrderQuoteInputSchema>;

export const ShippingDetailsInputSchema = z.object({
  recipientName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(6).max(30),
  guestEmail: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
  city: z.string().trim().min(2).max(80),
  streetAddress: z.string().trim().min(4).max(240),
  postalCode: z.string().trim().max(20).optional(),
  deliveryNotes: z.string().trim().max(500).optional(),
});
export type ShippingDetailsInput = z.infer<typeof ShippingDetailsInputSchema>;

export const CreateCodOrderInputSchema = z
  .object({
    items: z.array(CartProductItemInputSchema).default([]),
    bundles: z.array(CartBundleItemInputSchema).default([]),
    expectedTotalAmount: z.number().nonnegative().optional(),
    shipping: ShippingDetailsInputSchema,
  })
  .refine((data) => data.items.length > 0 || data.bundles.length > 0, {
    message: 'Order must include at least one product or pre-built bundle',
  });
export type CreateCodOrderInput = z.infer<typeof CreateCodOrderInputSchema>;

export const GuestOrderLookupQuerySchema = z.object({
  token: z.string().trim().min(8).optional(),
  phone: z.string().trim().min(6).max(30).optional(),
});
export type GuestOrderLookupQuery = z.infer<typeof GuestOrderLookupQuerySchema>;

export const UpdateOrderStatusInputSchema = z.object({
  status: OrderStatusSchema,
  adminNotes: z.string().trim().max(500).optional(),
});
export type UpdateOrderStatusInput = z.infer<typeof UpdateOrderStatusInputSchema>;

// ============================================================================
// Moroccan Retailers, Price/Stock Offers & Scraper DTOs
// ============================================================================

export const MerchantScrapeConfigSchema = z
  .object({
    useJsonLd: z.boolean().default(true),
    priceSelector: z.string().trim().max(240).optional(),
    originalPriceSelector: z.string().trim().max(240).optional(),
    stockSelector: z.string().trim().max(240).optional(),
    inStockKeywords: z.array(z.string().trim().min(1)).optional(),
    outOfStockKeywords: z.array(z.string().trim().min(1)).optional(),
  })
  .nullable()
  .optional();
export type MerchantScrapeConfig = z.infer<typeof MerchantScrapeConfigSchema>;

export const CreateMerchantInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case')
    .optional(),
  websiteUrl: z.string().trim().url('Must be a valid https:// website URL'),
  logoUrl: z.string().trim().url().nullable().optional(),
  city: z.string().trim().min(2).max(80).nullable().optional(),
  deliveryNotes: z.string().trim().max(300).nullable().optional(),
  isActive: z.boolean().default(true),
  scrapeSelectorConfig: MerchantScrapeConfigSchema,
});
export type CreateMerchantInput = z.infer<typeof CreateMerchantInputSchema>;

export const UpdateMerchantInputSchema = CreateMerchantInputSchema.partial();
export type UpdateMerchantInput = z.infer<typeof UpdateMerchantInputSchema>;

export const UpsertMerchantOfferInputSchema = z.object({
  productId: z.string().trim().min(1),
  merchantId: z.string().trim().min(1),
  productUrl: z.string().trim().url('Must be a valid product URL'),
  priceMad: z.number().positive('Price in MAD must be greater than 0').nullable().optional(),
  originalPriceMad: z.number().positive().nullable().optional(),
  stockStatus: MerchantStockStatusSchema.default('IN_STOCK'),
  isManualOverride: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
export type UpsertMerchantOfferInput = z.infer<
  typeof UpsertMerchantOfferInputSchema
>;

export const UpdateMerchantOfferInputSchema = UpsertMerchantOfferInputSchema.omit({
  productId: true,
  merchantId: true,
}).partial();
export type UpdateMerchantOfferInput = z.infer<
  typeof UpdateMerchantOfferInputSchema
>;

export const TriggerScrapeInputSchema = z.object({
  offerId: z.string().trim().min(1).optional(),
  merchantId: z.string().trim().min(1).optional(),
});
export type TriggerScrapeInput = z.infer<typeof TriggerScrapeInputSchema>;

export const TriggerDiscoveryInputSchema = z.object({
  productId: z.string().trim().min(1).optional(),
  merchantId: z.string().trim().min(1).optional(),
  replaceGuessedOffers: z.boolean().default(true),
});
export type TriggerDiscoveryInput = z.infer<typeof TriggerDiscoveryInputSchema>;
