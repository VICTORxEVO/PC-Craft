'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ExternalLink,
  MapPin,
  Plus,
  RefreshCw,
  Store,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import type { MerchantDto } from '@/lib/types';

export default function AdminMerchantsPage() {
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [city, setCity] = useState('Casablanca');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [priceSelector, setPriceSelector] = useState('');
  const [stockSelector, setStockSelector] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const { data, isLoading } = useQuery<{ items: MerchantDto[] }>({
    queryKey: ['admin', 'merchants'],
    queryFn: () =>
      apiFetch<{ items: MerchantDto[] }>('/merchants?includeInactive=true'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ merchant: MerchantDto }>('/merchants', {
        method: 'POST',
        body: {
          name: name.trim(),
          websiteUrl: websiteUrl.trim(),
          city: city.trim() || null,
          deliveryNotes: deliveryNotes.trim() || null,
          isActive: true,
          scrapeSelectorConfig: {
            useJsonLd: true,
            ...(priceSelector.trim()
              ? { priceSelector: priceSelector.trim() }
              : {}),
            ...(stockSelector.trim()
              ? { stockSelector: stockSelector.trim() }
              : {}),
          },
        },
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'merchants'] });
      toast.success(`Added Moroccan retailer "${res.merchant.name}"`);
      setName('');
      setWebsiteUrl('');
      setDeliveryNotes('');
      setPriceSelector('');
      setStockSelector('');
      setShowAddForm(false);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to create merchant'
      );
    },
  });

  const syncMutation = useMutation({
    mutationFn: (merchantId?: string) =>
      apiFetch<{
        total: number;
        updated: number;
        skippedManualOverride: number;
        blocked: number;
        failed: number;
      }>('/admin/scraper/sync', {
        method: 'POST',
        body: merchantId ? { merchantId } : {},
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'merchants'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      toast.success(
        `Scrape complete: ${res.updated} updated, ${res.skippedManualOverride} manual-locked, ${res.blocked} blocked, ${res.failed} failed`
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Scraper sync failed'
      );
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (merchant: MerchantDto) =>
      apiFetch(`/merchants/${encodeURIComponent(merchant.id)}`, {
        method: 'PATCH',
        body: { isActive: !merchant.isActive },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'merchants'] });
      toast.success('Updated store status');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/merchants/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'merchants'] });
      toast.success('Merchant deleted');
    },
  });

  const merchants = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-secondary)]">
            Price &amp; Stock Sources
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">
            Moroccan Retailers &amp; Scraper
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={syncMutation.isPending}
            onClick={() => syncMutation.mutate(undefined)}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${syncMutation.isPending ? 'animate-spin' : ''}`}
            />
            {syncMutation.isPending ? 'Syncing...' : 'Sync All Stores Now'}
          </Button>
          <Button size="sm" onClick={() => setShowAddForm((prev) => !prev)}>
            <Plus className="h-4 w-4" />
            Add Moroccan Store
          </Button>
        </div>
      </div>

      {showAddForm && (
        <Card className="p-6">
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-4"
          >
            <h2 className="font-display text-base font-bold">
              Add New Moroccan PC Retailer
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Store Name *
                </label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="NextLevelPC.ma"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Website URL *
                </label>
                <Input
                  required
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://nextlevelpc.ma"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">City</label>
                <Input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Casablanca / Rabat / Tangier"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Delivery Notes
                </label>
                <Input
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="24–48h nationwide shipping"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  CSS Price Selector (Optional fallback)
                </label>
                <Input
                  value={priceSelector}
                  onChange={(e) => setPriceSelector(e.target.value)}
                  placeholder=".price .woocommerce-Price-amount"
                  className="font-mono-spec text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  CSS Stock Selector (Optional fallback)
                </label>
                <Input
                  value={stockSelector}
                  onChange={(e) => setStockSelector(e.target.value)}
                  placeholder=".stock, #product-availability"
                  className="font-mono-spec text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowAddForm(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? 'Saving...' : 'Save Store'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      ) : merchants.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title="No Moroccan stores configured yet"
          description="Add Moroccan PC retailers like SetupGame, UltraPC, PCGamer.ma, AtlasGaming, or Iris.ma."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {merchants.map((merchant) => (
            <Card key={merchant.id} className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={
                      merchant.logoUrl ??
                      'https://placehold.co/80x80/28211d/f5efe6?text=MA'
                    }
                    alt={merchant.name}
                    className="h-12 w-12 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-bold">
                        {merchant.name}
                      </h2>
                      <Badge tone={merchant.isActive ? 'ok' : 'default'}>
                        {merchant.isActive ? 'Active' : 'Paused'}
                      </Badge>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                      {merchant.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {merchant.city}
                        </span>
                      )}
                      <a
                        href={merchant.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                      >
                        {merchant.websiteUrl.replace(/^https?:\/\//, '')}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {merchant.deliveryNotes && (
                <p className="text-xs text-[var(--text-secondary)]">
                  {merchant.deliveryNotes}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge tone="amber" className="font-mono-spec">
                  {merchant.offersCount ?? 0} tracked offers
                </Badge>
                <Badge tone="ok" className="font-mono-spec">
                  {merchant.inStockOffersCount ?? 0} in stock
                </Badge>
                {(merchant.failedScrapesCount ?? 0) > 0 && (
                  <Badge tone="warn" className="font-mono-spec">
                    {merchant.failedScrapesCount} scrape alerts
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={syncMutation.isPending}
                    onClick={() => syncMutation.mutate(merchant.id)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sync Store
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleActiveMutation.mutate(merchant)}
                  >
                    {merchant.isActive ? 'Pause' : 'Activate'}
                  </Button>
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => deleteMutation.mutate(merchant.id)}
                  className="text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] hover:text-[var(--status-error)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
