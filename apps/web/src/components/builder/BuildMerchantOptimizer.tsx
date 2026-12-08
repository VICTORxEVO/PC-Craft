'use client';

import { useMemo } from 'react';
import { ExternalLink, Store, Sparkles } from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { formatPrice } from '@/lib/format';
import type { MerchantOfferDto, ProductDto } from '@/lib/types';

interface OptimizerPartEntry {
  product: ProductDto;
  quantity?: number;
}

export function BuildMerchantOptimizer({
  parts,
}: {
  parts: OptimizerPartEntry[];
}) {
  const analysis = useMemo(() => {
    let mixAndMatchTotal = 0;
    const perPartBest: Array<{
      product: ProductDto;
      quantity: number;
      bestOffer: MerchantOfferDto | null;
      unitPrice: number;
    }> = [];

    const merchantBuckets = new Map<
      string,
      {
        merchantName: string;
        merchantCity: string | null;
        inStockPartsCount: number;
        totalMad: number;
      }
    >();

    for (const entry of parts) {
      const qty = entry.quantity ?? 1;
      const offers = entry.product.offers ?? [];
      const inStockOffers = offers.filter(
        (o) => o.stockStatus === 'IN_STOCK' || o.stockStatus === 'LOW_STOCK'
      );
      const best =
        inStockOffers.find((o) => o.priceMad !== null) ??
        inStockOffers[0] ??
        entry.product.bestOffer ??
        offers[0] ??
        null;
      const unitPrice =
        best && best.priceMad !== null
          ? best.priceMad
          : entry.product.lowestPriceMad ?? entry.product.effectivePrice;

      mixAndMatchTotal += unitPrice * qty;
      perPartBest.push({
        product: entry.product,
        quantity: qty,
        bestOffer: best,
        unitPrice,
      });

      for (const offer of inStockOffers) {
        if (offer.priceMad === null) continue;
        const curr = merchantBuckets.get(offer.merchant.id) ?? {
          merchantName: offer.merchant.name,
          merchantCity: offer.merchant.city,
          inStockPartsCount: 0,
          totalMad: 0,
        };
        curr.inStockPartsCount += 1;
        curr.totalMad += offer.priceMad * qty;
        merchantBuckets.set(offer.merchant.id, curr);
      }
    }

    const singleStoreOptions = Array.from(merchantBuckets.values())
      .sort((a, b) => {
        if (b.inStockPartsCount !== a.inStockPartsCount) {
          return b.inStockPartsCount - a.inStockPartsCount;
        }
        return a.totalMad - b.totalMad;
      })
      .slice(0, 3);

    return {
      mixAndMatchTotal,
      perPartBest,
      singleStoreOptions,
    };
  }, [parts]);

  if (parts.length === 0) {
    return (
      <Card className="p-5">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Store className="h-4 w-4 text-[var(--accent-primary)]" />
          Moroccan Build Cost Optimizer
        </div>
        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          Add hardware components to compare the cheapest mix-and-match total
          across SetupGame, UltraPC, PCGamer.ma, AtlasGaming, and Iris.ma.
        </p>
      </Card>
    );
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
          <h3 className="text-sm font-bold">Moroccan Cost Optimizer</h3>
        </div>
        <Badge tone="ok" className="text-[10px]">
          Mix &amp; Match
        </Badge>
      </div>

      {/* Cheapest Mix & Match Total */}
      <div className="rounded-xl border border-[color-mix(in_srgb,var(--accent-primary)_35%,transparent)] bg-[color-mix(in_srgb,var(--accent-primary)_8%,var(--bg-elevated))] p-3.5">
        <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
          Cheapest Across Moroccan Stores ({parts.length} parts)
        </p>
        <p className="font-mono-spec mt-1 text-2xl font-bold text-[var(--accent-primary)]">
          {formatPrice(analysis.mixAndMatchTotal)}
        </p>
      </div>

      {/* Single-Store Comparison */}
      {analysis.singleStoreOptions.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Single-Store Availability
          </p>
          <div className="space-y-1.5">
            {analysis.singleStoreOptions.map((store) => (
              <div
                key={store.merchantName}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold">{store.merchantName}</span>
                  <span className="ml-1.5 text-[11px] text-[var(--text-secondary)]">
                    ({store.inStockPartsCount}/{parts.length} in stock)
                  </span>
                </div>
                <span className="font-mono-spec font-semibold">
                  {formatPrice(store.totalMad)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Outbound Buy Links Per Part */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Best Moroccan Store Links
        </p>
        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {analysis.perPartBest.map((entry, idx) => (
            <div
              key={`${entry.product.id}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-[var(--text-primary)]">
                  {entry.product.name}
                  {entry.quantity > 1 ? ` ×${entry.quantity}` : ''}
                </p>
                <p className="font-mono-spec text-[11px] text-[var(--text-secondary)]">
                  {entry.bestOffer
                    ? `${entry.bestOffer.merchant.name} · ${formatPrice(entry.unitPrice * entry.quantity)}`
                    : formatPrice(entry.unitPrice * entry.quantity)}
                </p>
              </div>
              {entry.bestOffer ? (
                <a
                  href={entry.bestOffer.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button size="sm" variant="secondary">
                    Buy
                    <ExternalLink className="h-3 w-3" />
                  </Button>
                </a>
              ) : (
                <Badge tone="default" className="text-[10px]">
                  No link
                </Badge>
              )}
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
