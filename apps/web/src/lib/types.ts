import type {
  CompatibilityEvaluationResult,
  HardwareCategory,
  MerchantScrapeConfig,
  MerchantStockStatus,
  OrderStatus,
  ScrapeStatus,
  StorageProvider,
  UserRole,
} from '@ibuildit/shared';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  city: string | null;
  streetAddress: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthMeResponse {
  user: UserDto;
  activeSessionsCount: number;
}

export interface ProductImageDto {
  id: string;
  url: string;
  storageProvider: StorageProvider;
  storageKey: string | null;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface MerchantDto {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string;
  logoUrl: string | null;
  city: string | null;
  deliveryNotes: string | null;
  isActive: boolean;
  scrapeSelectorConfig?: MerchantScrapeConfig;
  offersCount?: number;
  inStockOffersCount?: number;
  failedScrapesCount?: number;
}

export interface MerchantOfferDto {
  id: string;
  productId: string;
  merchantId: string;
  productUrl: string;
  priceMad: number | null;
  originalPriceMad: number | null;
  stockStatus: MerchantStockStatus;
  isManualOverride: boolean;
  isActive: boolean;
  lastScrapedAt: string | null;
  scrapeStatus: ScrapeStatus;
  scrapeError: string | null;
  merchant: {
    id: string;
    name: string;
    slug: string;
    websiteUrl: string;
    logoUrl: string | null;
    city: string | null;
    deliveryNotes: string | null;
    isActive: boolean;
  };
  product?: {
    id: string;
    name: string;
    slug: string;
    category: HardwareCategory;
    brand?: string;
  };
}

export interface ProductDto {
  id: string;
  name: string;
  slug: string;
  sku: string;
  brand: string;
  category: HardwareCategory;
  description: string;
  price: number;
  discountPrice: number | null;
  effectivePrice: number;
  lowestPriceMad?: number;
  highestPriceMad?: number;
  stock: number;
  inStockOffersCount?: number;
  offersCount?: number;
  bestOffer?: MerchantOfferDto | null;
  offers?: MerchantOfferDto[];
  specs: Record<string, unknown>;
  averageRating: number;
  reviewCount: number;
  isFeatured: boolean;
  isActive: boolean;
  primaryImageUrl: string | null;
  images: ProductImageDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductReviewDto {
  id: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
}

export interface ProductListResponse {
  items: ProductDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ProductDetailResponse {
  product: ProductDto;
  reviews: ProductReviewDto[];
}

export interface FacetBucket<T = string> {
  value: T;
  count: number;
}

export interface ProductFacetsDto {
  categories: FacetBucket<HardwareCategory>[];
  brands: FacetBucket<string>[];
  priceRange: {
    min: number;
    max: number;
  };
  inStockCount: number;
  specs: {
    sockets: FacetBucket<string>[];
    memoryTypes: FacetBucket<string>[];
    formFactors: FacetBucket<string>[];
    storageTypes: FacetBucket<string>[];
    chipsetBrands: FacetBucket<string>[];
    coolerTypes: FacetBucket<string>[];
    vramGb: FacetBucket<number>[];
    wattages: FacetBucket<number>[];
    atx3ReadyCount: number;
  };
}

export interface BundleItemDto {
  id: string;
  slotCategory: HardwareCategory;
  quantity: number;
  product: ProductDto;
}

export interface BundleDto {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  targetTier: string;
  bundlePrice: number;
  partsTotal: number;
  savingsAmount: number;
  savingsPercent: number;
  coverImageUrl: string;
  imageProvider?: StorageProvider;
  imageStorageKey?: string | null;
  isFeatured: boolean;
  isActive: boolean;
  availableStock: number;
  inStock: boolean;
  estimatedWattage: number;
  recommendedPsuWatts: number;
  isCompatible: boolean;
  compatibility: CompatibilityEvaluationResult;
  items: BundleItemDto[];
}

export interface UnavailableBuildPartDto {
  productId: string;
  name: string;
  slug: string;
  slotCategory: HardwareCategory;
  requestedQuantity: number;
  availableStock: number;
  reason: 'ARCHIVED' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK';
}

export interface CustomBuildItemDto {
  id: string;
  slotCategory: HardwareCategory;
  quantity: number;
  product: ProductDto;
}

export interface BuildShowcaseImageDto {
  url: string;
  storageProvider: StorageProvider;
  storageKey?: string | null;
  altText?: string | null;
}

export interface CustomBuildDto {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  userId: string | null;
  user: {
    id: string;
    name: string;
    avatarUrl: string | null;
  } | null;
  isGuestBuild: boolean;
  isPublic: boolean;
  savedTotalPrice: number;
  liveTotalPrice: number;
  estimatedWattage: number;
  isCompatible: boolean;
  compatibility: CompatibilityEvaluationResult;
  unavailableParts: UnavailableBuildPartDto[];
  hasUnavailableParts: boolean;
  showcaseImages: BuildShowcaseImageDto[];
  likesCount: number;
  viewerHasLiked?: boolean;
  items: CustomBuildItemDto[];
  createdAt: string;
  updatedAt: string;
}

export interface CommunityBuildListResponse {
  items: CustomBuildDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface OrderQuoteIssueDto {
  type:
    | 'PRODUCT_NOT_FOUND'
    | 'PRODUCT_INACTIVE'
    | 'BUNDLE_NOT_FOUND'
    | 'BUNDLE_INACTIVE'
    | 'INSUFFICIENT_STOCK';
  productId?: string;
  bundleId?: string;
  name?: string;
  requestedQuantity?: number;
  availableStock?: number;
  message: string;
}

export interface OrderQuoteDto {
  isValidForCheckout: boolean;
  issues: OrderQuoteIssueDto[];
  items: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    sourceLabel: string | null;
    product: ProductDto;
  }>;
  bundles: Array<{
    bundleId: string;
    name: string;
    slug: string;
    coverImageUrl: string;
    quantity: number;
    unitBundlePrice: number;
    unitPartsSum: number;
    unitSavings: number;
    lineTotal: number;
  }>;
  pricing: {
    subtotal: number;
    discountAmount: number;
    netMerchandiseTotal: number;
    shippingFee: number;
    freeShippingThreshold: number;
    amountUntilFreeShipping: number;
    totalAmount: number;
  };
}

export interface OrderItemDto {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  unitPrice: number;
  lineTotal: number;
  quantity: number;
  sourceLabel: string | null;
  productSlug: string | null;
  category: HardwareCategory | null;
  primaryImageUrl: string | null;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  userId: string | null;
  isGuestOrder: boolean;
  guestEmail: string | null;
  guestLookupToken?: string | null;
  status: OrderStatus;
  paymentMethod: string;
  recipientName: string;
  phone: string;
  city: string;
  streetAddress: string;
  postalCode: string | null;
  deliveryNotes: string | null;
  adminNotes?: string | null;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  totalAmount: number;
  expiresAt: string | null;
  confirmedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDto[];
}

export interface AdminStatsDto {
  revenue: {
    deliveredRevenue: number;
    pipelineRevenue: number;
  };
  pendingConfirmationsCount: number;
  ordersByStatus: Record<OrderStatus, number> & {
    total: number;
  };
  catalogSummary: {
    totalProducts: number;
    activeProducts: number;
    outOfStockCount: number;
    activeBundlesCount: number;
  };
  comparisonSummary?: {
    merchantsCount: number;
    activeMerchantsCount: number;
    activeOffersCount: number;
    inStockOffersCount: number;
    outOfStockOffersCount: number;
    failedScrapesCount: number;
    blockedScrapesCount: number;
    inStockRatePercent: number;
  };
  recentFailedOffers?: MerchantOfferDto[];
  lowStockParts: ProductDto[];
  recentOrders: OrderDto[];
}

export interface AdminOrderListResponse {
  items: OrderDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface UploadConfigDto {
  defaultProvider: 'LOCAL' | 'SUPABASE';
  maxFileSizeMb: number;
  providers: {
    LOCAL: boolean;
    SUPABASE: boolean;
    EXTERNAL_URL: boolean;
  };
}

export interface WishlistItemDto {
  id: string;
  productId: string;
  createdAt: string;
  product: ProductDto;
}
