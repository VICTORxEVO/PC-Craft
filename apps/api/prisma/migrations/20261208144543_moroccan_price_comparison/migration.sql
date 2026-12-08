-- CreateEnum
CREATE TYPE "MerchantStockStatus" AS ENUM ('IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'PREORDER');

-- CreateEnum
CREATE TYPE "ScrapeStatus" AS ENUM ('NEVER', 'OK', 'FAILED', 'BLOCKED');

-- CreateTable
CREATE TABLE "Merchant" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "websiteUrl" TEXT NOT NULL,
    "logoUrl" TEXT,
    "city" TEXT,
    "deliveryNotes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "scrapeSelectorConfig" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Merchant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MerchantOffer" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "productUrl" TEXT NOT NULL,
    "priceMad" DECIMAL(10,2) NOT NULL,
    "originalPriceMad" DECIMAL(10,2),
    "stockStatus" "MerchantStockStatus" NOT NULL DEFAULT 'IN_STOCK',
    "isManualOverride" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastScrapedAt" TIMESTAMP(3),
    "scrapeStatus" "ScrapeStatus" NOT NULL DEFAULT 'NEVER',
    "scrapeError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MerchantOffer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Merchant_slug_key" ON "Merchant"("slug");

-- CreateIndex
CREATE INDEX "MerchantOffer_productId_isActive_priceMad_idx" ON "MerchantOffer"("productId", "isActive", "priceMad");

-- CreateIndex
CREATE INDEX "MerchantOffer_merchantId_isActive_idx" ON "MerchantOffer"("merchantId", "isActive");

-- CreateIndex
CREATE INDEX "MerchantOffer_scrapeStatus_idx" ON "MerchantOffer"("scrapeStatus");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantOffer_productId_merchantId_key" ON "MerchantOffer"("productId", "merchantId");

-- AddForeignKey
ALTER TABLE "MerchantOffer" ADD CONSTRAINT "MerchantOffer_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantOffer" ADD CONSTRAINT "MerchantOffer_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
