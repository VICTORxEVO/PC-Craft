'use client';

import Link from 'next/link';
import { ExternalLink, Heart, Star, Store, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORY_METADATA } from '@ibuildit/shared';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { useWishlist } from '@/hooks/useWishlist';
import { formatPrice } from '@/lib/format';
import type { ProductDto } from '@/lib/types';
import { useBuilderStore } from '@/stores/useBuilderStore';

function getHighlightSpecs(product: ProductDto): string[] {
  const s = product.specs;
  switch (product.category) {
    case 'CPU':
      return [
        String(s.socket ?? ''),
        `${s.cores}C/${s.threads}T`,
        `${s.tdpWatts}W TDP`,
      ].filter(Boolean);
    case 'CPU_COOLER':
      return [
        s.coolerType === 'AIO' ? `${s.radiatorSizeMm}mm AIO` : `Air · ${s.heightMm}mm`,
        `Up to ${s.maxTdpWatts}W`,
      ];
    case 'MOTHERBOARD':
      return [
        String(s.socket ?? ''),
        String(s.chipset ?? ''),
        String(s.memoryType ?? ''),
        String(s.formFactor ?? '').replaceAll('_', ' '),
      ].filter(Boolean);
    case 'RAM':
      return [
        `${s.totalCapacityGb}GB ${s.memoryType}`,
        `${s.speedMhz} MT/s`,
        String(s.casLatency ?? ''),
      ].filter(Boolean);
    case 'STORAGE':
      return [
        `${Number(s.capacityGb) >= 1000 ? `${Number(s.capacityGb) / 1000}TB` : `${s.capacityGb}GB`}`,
        String(s.interface ?? ''),
      ].filter(Boolean);
    case 'GPU':
      return [
        `${s.vramGb}GB ${s.vramType}`,
        `${s.lengthMm}mm`,
        `${s.tdpWatts}W`,
      ];
    case 'CASE':
      return [
        String(s.caseType ?? '').replaceAll('_', ' '),
        `GPU ≤ ${s.maxGpuLengthMm}mm`,
        `${s.driveBays35}× 3.5"`,
      ];
    case 'PSU':
      return [
        `${s.wattage}W`,
        String(s.efficiencyRating ?? ''),
        s.atx3Ready ? 'ATX 3.0' : String(s.formFactor ?? ''),
      ].filter(Boolean);
  }
}

export function ProductCard({ product }: { product: ProductDto }) {
  const setPart = useBuilderStore((s) => s.setPart);
  const { isWishlisted, toggleWishlist } = useWishlist();

  const wishlisted = isWishlisted(product.id);
  const offersCount = product.offersCount ?? product.offers?.length ?? 0;
  const inStockStores = product.inStockOffersCount ?? product.stock;
  const bestOffer = product.bestOffer ?? product.offers?.[0] ?? null;
  const bestPrice = product.lowestPriceMad ?? product.effectivePrice;
  const highlights = getHighlightSpecs(product);
  const catMeta = CATEGORY_METADATA[product.category];
  const outOfStock = inStockStores <= 0;

  return (
    <Card className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent-primary)_45%,var(--border-subtle))] hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--bg-elevated)]">
        <Link href={`/products/${product.slug}`} className="block h-full w-full">
          <img
            src={
              product.primaryImageUrl ??
              'https://placehold.co/600x450/28211d/f5efe6?text=Hardware'
            }
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-103"
          />
        </Link>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge tone="default" className="bg-[var(--bg-primary)]/90 backdrop-blur-xs">
            {catMeta.shortLabel}
          </Badge>
          {offersCount > 0 && (
            <Badge tone="amber" className="bg-[var(--bg-primary)]/90 backdrop-blur-xs">
              <Store className="h-3 w-3" />
              {offersCount} {offersCount === 1 ? 'store' : 'stores'}
            </Badge>
          )}
        </div>
        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xs transition-colors ${
            wishlisted
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
              : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/85 text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]'
          }`}
        >
          <Heart className={`h-4 w-4 ${wishlisted ? 'fill-current' : ''}`} />
        </button>
        {outOfStock && (
          <div className="pointer-events-none absolute bottom-3 left-3">
            <Badge tone="error">Out of Stock</Badge>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <span className="font-medium">{product.brand}</span>
          {product.reviewCount > 0 && (
            <span className="font-mono-spec inline-flex items-center gap-1 text-[var(--accent-secondary)]">
              <Star className="h-3 w-3 fill-current" />
              {product.averageRating.toFixed(1)} ({product.reviewCount})
            </span>
          )}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
        >
          {product.name}
        </Link>

        {/* Key Specs Chips */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {highlights.map((chip) => (
            <span
              key={chip}
              className="font-mono-spec rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
            >
              {chip}
            </span>
          ))}
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                {bestOffer ? `Best at ${bestOffer.merchant.name}` : 'From'}
              </p>
              <span className="font-mono-spec text-lg font-bold text-[var(--accent-primary)]">
                {formatPrice(bestPrice)}
              </span>
            </div>
            {!outOfStock ? (
              <span className="text-[11px] font-medium text-[var(--status-ok)]">
                In stock · {inStockStores}{' '}
                {inStockStores === 1 ? 'shop' : 'shops'}
              </span>
            ) : (
              <span className="text-[11px] font-medium text-[var(--status-error)]">
                Out of stock
              </span>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link href={`/products/${product.slug}#compare-stores`}>
              <Button size="sm" className="w-full">
                <ExternalLink className="h-3.5 w-3.5" />
                Compare
              </Button>
            </Link>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setPart(product);
                toast.success(`Added ${product.name} to PC Builder`, {
                  description: `Placed in ${catMeta.shortLabel} slot`,
                });
              }}
            >
              <Wrench className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              + Builder
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
