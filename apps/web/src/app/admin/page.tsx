'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ExternalLink,
  Plus,
  RefreshCw,
  Store,
  Tag,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatPrice } from '@/lib/format';
import type { AdminStatsDto } from '@/lib/types';

export default function AdminOverviewPage() {
  const queryClient = useQueryClient();

  const { data, isLoading, isFetching, refetch } = useQuery<AdminStatsDto>({
    queryKey: ['admin', 'stats'],
    queryFn: () => apiFetch<AdminStatsDto>('/admin/stats'),
    staleTime: 15_000,
  });

  const syncAllMutation = useMutation({
    mutationFn: () =>
      apiFetch<{
        total: number;
        updated: number;
        skippedManualOverride: number;
        blocked: number;
        failed: number;
      }>('/admin/scraper/sync', {
        method: 'POST',
        body: {},
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      toast.success(
        `Sync finished: ${res.updated} updated, ${res.blocked} blocked, ${res.failed} failed (of ${res.total})`
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Scraper sync failed'
      );
    },
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 lg:col-span-6" />
          <Skeleton className="h-80 lg:col-span-6" />
        </div>
      </div>
    );
  }

  const cmp = data.comparisonSummary;
  const failedTotal =
    (cmp?.failedScrapesCount ?? 0) + (cmp?.blockedScrapesCount ?? 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-secondary)]">
            Morocco Price &amp; Stock Engine
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">
            Admin Overview
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => syncAllMutation.mutate()}
            disabled={syncAllMutation.isPending}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${syncAllMutation.isPending ? 'animate-spin' : ''}`}
            />
            {syncAllMutation.isPending ? 'Syncing Stores...' : 'Sync All Prices'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            Refresh
          </Button>
          <Link href="/admin/products/new">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              New Product
            </Button>
          </Link>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Moroccan Retailers
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)]">
              <Store className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono-spec mt-3 text-2xl font-bold text-[var(--text-primary)]">
            {cmp?.activeMerchantsCount ?? 0}
            <span className="ml-1.5 text-sm font-normal text-[var(--text-secondary)]">
              / {cmp?.merchantsCount ?? 0}
            </span>
          </p>
          <Link
            href="/admin/merchants"
            className="mt-1 inline-block text-xs font-semibold text-[var(--accent-primary)] hover:underline"
          >
            Manage Moroccan Stores →
          </Link>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Tracked Store Offers
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--status-ok)_14%,transparent)] text-[var(--status-ok)]">
              <Tag className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono-spec mt-3 text-2xl font-bold text-[var(--text-primary)]">
            {cmp?.activeOffersCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {cmp?.inStockOffersCount ?? 0} in stock ({cmp?.inStockRatePercent ?? 0}%) ·{' '}
            {cmp?.outOfStockOffersCount ?? 0} OOS
          </p>
        </Card>

        <Card
          className={
            failedTotal > 0
              ? 'border-[color-mix(in_srgb,var(--status-warn)_45%,transparent)] bg-[color-mix(in_srgb,var(--status-warn)_8%,var(--bg-surface))] p-5'
              : 'p-5'
          }
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Scraper Alerts
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--status-warn)_16%,transparent)] text-[var(--status-warn)]">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono-spec mt-3 text-2xl font-bold text-[var(--text-primary)]">
            {failedTotal}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {cmp?.blockedScrapesCount ?? 0} blocked · {cmp?.failedScrapesCount ?? 0}{' '}
            failed
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Active Catalog Parts
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-muted)] text-[var(--accent-primary)]">
              <Boxes className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono-spec mt-3 text-2xl font-bold text-[var(--text-primary)]">
            {data.catalogSummary.activeProducts}
            <span className="ml-1.5 text-sm font-normal text-[var(--text-secondary)]">
              / {data.catalogSummary.totalProducts}
            </span>
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {data.catalogSummary.outOfStockCount} unavailable everywhere ·{' '}
            {data.catalogSummary.activeBundlesCount} rigs
          </p>
        </Card>
      </div>

      {/* Lower Two-Column Grid: Low Availability Parts + Failed/Blocked Scraper Alerts */}
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="p-5 xl:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[var(--status-warn)]" />
              <h2 className="font-display text-base font-bold">
                Low Moroccan Store Coverage (≤ 1 store in stock)
              </h2>
            </div>
            <Link
              href="/admin/products"
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Manage Catalog
            </Link>
          </div>

          {data.lowStockParts.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-[var(--status-ok)]">
              <CheckCircle2 className="h-4 w-4" />
              Every active component is in stock at 2+ Moroccan retailers!
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {data.lowStockParts.slice(0, 8).map((part) => (
                <div
                  key={part.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-muted)] text-[var(--accent-primary)]">
                      <CategoryIcon category={part.category} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {part.name}
                      </p>
                      <p className="font-mono-spec text-xs text-[var(--text-secondary)]">
                        {part.sku} · {formatPrice(part.effectivePrice)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge
                      tone={
                        (part.inStockOffersCount ?? part.stock) === 0
                          ? 'error'
                          : 'warn'
                      }
                    >
                      {(part.inStockOffersCount ?? part.stock) === 0
                        ? '0 stores'
                        : '1 store'}
                    </Badge>
                    <Link href={`/admin/products/${part.slug}/edit`}>
                      <Button variant="secondary" size="sm">
                        Edit Offers
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 xl:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="font-display text-base font-bold">
                Scraper Warnings &amp; Manual Overrides Needed
              </h2>
            </div>
            <Link
              href="/admin/merchants"
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Stores &amp; Selectors
            </Link>
          </div>

          {!data.recentFailedOffers || data.recentFailedOffers.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-[var(--status-ok)]">
              <CheckCircle2 className="h-4 w-4" />
              No failed or blocked scraper offers!
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {data.recentFailedOffers.map((offer) => (
                <div
                  key={offer.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">
                        {offer.product?.name ?? offer.productId}
                      </span>
                      <Badge
                        tone={
                          offer.scrapeStatus === 'BLOCKED' ? 'warn' : 'error'
                        }
                        className="text-[10px]"
                      >
                        {offer.scrapeStatus}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                      {offer.merchant.name} ·{' '}
                      {offer.scrapeError ?? 'Check URL or selectors'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <a
                      href={offer.productUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button size="sm" variant="ghost">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </a>
                    {offer.product?.slug && (
                      <Link href={`/admin/products/${offer.product.slug}/edit`}>
                        <Button size="sm" variant="secondary">
                          Override
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
