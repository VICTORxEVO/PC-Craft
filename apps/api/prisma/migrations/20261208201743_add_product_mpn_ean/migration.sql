-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "ean" TEXT,
ADD COLUMN     "mpn" TEXT;

-- CreateIndex
CREATE INDEX "Product_mpn_idx" ON "Product"("mpn");

-- CreateIndex
CREATE INDEX "Product_ean_idx" ON "Product"("ean");
