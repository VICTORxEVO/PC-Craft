'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ExternalLink,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Store,
  Trash2,
} from 'lucide-react';
import type { MerchantStockStatus } from '@ibuildit/shared';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatPrice, getStockStatusMeta } from '@/lib/format';
import type { MerchantDto, MerchantOfferDto } from '@/lib/types';

export function ProductOffersManager({ productId }: { productId: string }) {
  const queryClient = useQueryClient();

  const [merchantId, setMerchantId] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [priceMad, setPriceMad] = useState('');
  const [stockStatus, setStockStatus] =
    useState<MerchantStockStatus>('IN_STOCK');
  const [isManualOverride, setIsManualOverride] = useState(false);

  const { data: merchantsData } = useQuery<{ items: MerchantDto[] }>({
    queryKey: ['admin', 'merchants'],
    queryFn: () =>
      apiFetch<{ items: MerchantDto[] }>('/merchants?includeInactive=true'),
  });

  const { data: offersData } = useQuery<{ items: MerchantOfferDto[] }>({
    queryKey: ['admin', 'product-offers', productId],
    queryFn: () =>
      apiFetch<{ items: MerchantOfferDto[] }>(
        `/merchants/offers?productId=${encodeURIComponent(productId)}`
      ),
  });

  const upsertMutation = useMutation({
    mutationFn: () =>
      apiFetch('/merchants/offers', {
        method: 'POST',
        body: {
          productId,
          merchantId,
          productUrl: productUrl.trim(),
          priceMad: priceMad.trim() ? Number(priceMad) : null,
          stockStatus,
          isManualOverride,
          isActive: true,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin', 'product-offers', productId],
      });
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      toast.success('Moroccan store offer saved!');
      setProductUrl('');
      setPriceMad('');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to save store offer'
      );
    },
  });

  const scrapeOfferMutation = useMutation({
    mutationFn: (offerId: string) =>
      apiFetch<{
        updated: number;
        skippedManualOverride: number;
        blocked: number;
        failed: number;
      }>('/admin/scraper/sync', {
        method: 'POST',
        body: { offerId },
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({
        queryKey: ['admin', 'product-offers', productId],
      });
      if (res.updated > 0) toast.success('Price & stock updated from store!');
      else if (res.skippedManualOverride > 0)
        toast.info('Checked OK (manual override lock kept your price)');
      else if (res.blocked > 0)
        toast.warning('Store blocked automated scrape (use manual override)');
      else toast.error('Could not parse price from URL');
    },
  });

  const deleteOfferMutation = useMutation({
    mutationFn: (offerId: string) =>
      apiFetch(`/merchants/offers/${encodeURIComponent(offerId)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin', 'product-offers', productId],
      });
      toast.success('Store offer removed');
    },
  });

  const discoverMutation = useMutation({
    mutationFn: () =>
      apiFetch<{
        merchantsScanned: number;
        discoveredCount: number;
        inStockCount: number;
        outOfStockCount: number;
        removedCount: number;
      }>('/admin/scraper/discover', {
        method: 'POST',
        body: { productId, replaceGuessedOffers: true },
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({
        queryKey: ['admin', 'product-offers', productId],
      });
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      toast.success(
        `Scanned ${res.merchantsScanned} Moroccan stores: found ${res.discoveredCount} real offers (${res.inStockCount} in stock, ${res.outOfStockCount} OOS)${
          res.removedCount > 0
            ? `, removed ${res.removedCount} for the wrong product`
            : ''
        }`
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Auto-discovery failed'
      );
    },
  });

  const merchants = merchantsData?.items ?? [];
  const offers = offersData?.items ?? [];

  return (
    <Card className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 text-[var(--accent-primary)]" />
          <h2 className="font-display text-base font-bold">
            Moroccan Store Offers &amp; Stock Links ({offers.length})
          </h2>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={discoverMutation.isPending}
          onClick={() => discoverMutation.mutate()}
        >
          <Search
            className={`h-3.5 w-3.5 ${discoverMutation.isPending ? 'animate-pulse' : ''}`}
          />
          {discoverMutation.isPending
            ? 'Scanning 42 Moroccan Stores...'
            : 'Auto-Discover Across 42 Stores'}
        </Button>
      </div>

      {/* Existing Offers */}
      {offers.length > 0 && (
        <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          {offers.map((offer) => {
            const stockMeta = getStockStatusMeta(offer.stockStatus);
            return (
              <div
                key={offer.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {offer.merchant.name}
                    </span>
                    <Badge tone={stockMeta.tone} className="text-[10px]">
                      {stockMeta.label}
                    </Badge>
                    {offer.isManualOverride && (
                      <Badge tone="amber" className="text-[10px]">
                        <Lock className="h-3 w-3" />
                        Manual Lock
                      </Badge>
                    )}
                    <Badge
                      tone={
                        offer.scrapeStatus === 'OK'
                          ? 'ok'
                          : offer.scrapeStatus === 'NEVER'
                            ? 'default'
                            : 'warn'
                      }
                      className="text-[10px]"
                    >
                      Scrape: {offer.scrapeStatus}
                    </Badge>
                  </div>
                  <a
                    href={offer.productUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-md items-center gap-1 truncate text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
                  >
                    {offer.productUrl}
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono-spec text-sm font-bold text-[var(--accent-primary)]">
                    {offer.priceMad !== null ? formatPrice(offer.priceMad) : 'N/A'}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={scrapeOfferMutation.isPending}
                    onClick={() => scrapeOfferMutation.mutate(offer.id)}
                    title="Scrape price & stock now"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => deleteOfferMutation.mutate(offer.id)}
                    className="text-[var(--status-error)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Update Offer Row */}
      <div className="grid gap-3 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 sm:grid-cols-12">
        <div className="sm:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold">
            Moroccan Store *
          </label>
          <select
            value={merchantId}
            onChange={(e) => setMerchantId(e.target.value)}
            className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
          >
            <option value="">Select store...</option>
            {merchants.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.city ?? 'Morocco'})
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-4">
          <label className="mb-1 block text-[11px] font-semibold">
            Direct Store Product URL *
          </label>
          <Input
            type="url"
            value={productUrl}
            onChange={(e) => setProductUrl(e.target.value)}
            placeholder="https://setupgame.ma/produit/..."
            className="text-xs"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold">
            Price (MAD) *
          </label>
          <Input
            type="number"
            min="1"
            step="1"
            value={priceMad}
            onChange={(e) => setPriceMad(e.target.value)}
            placeholder="4290"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold">
            Stock Availability *
          </label>
          <select
            value={stockStatus}
            onChange={(e) =>
              setStockStatus(e.target.value as MerchantStockStatus)
            }
            className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
          >
            <option value="IN_STOCK">In Stock</option>
            <option value="LOW_STOCK">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
            <option value="PREORDER">Pre-Order</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-12">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={isManualOverride}
              onChange={(e) => setIsManualOverride(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
            Lock as Manual Override (prevent automated scraper from overwriting or removing it)
          </label>

          <Button
            type="button"
            size="sm"
            disabled={
              !merchantId ||
              !productUrl.trim() ||
              !priceMad ||
              upsertMutation.isPending
            }
            onClick={() => upsertMutation.mutate()}
          >
            <Plus className="h-3.5 w-3.5" />
            {upsertMutation.isPending ? 'Saving...' : 'Add / Update Store Offer'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
