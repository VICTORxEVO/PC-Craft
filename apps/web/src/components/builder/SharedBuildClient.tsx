'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORY_METADATA } from '@ibuildit/shared';
import { BuildMerchantOptimizer } from '@/components/builder/BuildMerchantOptimizer';
import { WattageMeter } from '@/components/builder/WattageMeter';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  EmptyState,
  Skeleton,
} from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api-client';
import { formatDate, formatPrice, isProductAvailable } from '@/lib/format';
import type { CustomBuildDto } from '@/lib/types';
import { useBuilderStore } from '@/stores/useBuilderStore';

export function SharedBuildClient({ slug }: { slug: string }) {
  const router = useRouter();
  const loadFromSavedBuild = useBuilderStore((s) => s.loadFromSavedBuild);

  const { data, isLoading, isError } = useQuery<{ build: CustomBuildDto }>({
    queryKey: ['shared-build', slug],
    queryFn: () => apiFetch<{ build: CustomBuildDto }>(`/builds/${slug}`),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Saved build not found"
          description="This build snapshot may have been deleted or the URL is invalid."
          action={
            <Link href="/builder">
              <Button>Open PC Builder</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const { build } = data;
  const psuItem = build.items.find((i) => i.slotCategory === 'PSU');
  const psuWatts = psuItem ? Number(psuItem.product.specs.wattage ?? 0) : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <Card className="p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="amber">
                {build.isGuestBuild
                  ? 'Guest Share Snapshot'
                  : `Built by ${build.user?.name ?? 'Builder'}`}
              </Badge>
              {build.isCompatible ? (
                <Badge tone="ok">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Compatible
                </Badge>
              ) : (
                <Badge tone="error">Has Compatibility Issues</Badge>
              )}
              <span className="text-xs text-[var(--text-secondary)]">
                Saved {formatDate(build.createdAt)}
              </span>
            </div>

            <h1 className="mt-2.5 text-2xl font-bold sm:text-3xl">
              {build.name}
            </h1>
            {build.description && (
              <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
                {build.description}
              </p>
            )}
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            <span className="font-mono-spec text-3xl font-bold text-[var(--text-primary)]">
              {formatPrice(build.liveTotalPrice)}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => {
                  loadFromSavedBuild(build);
                  toast.success(`Loaded "${build.name}" into your PC Builder`);
                  router.push('/builder');
                }}
              >
                <Wrench className="h-4 w-4" />
                Customize in Builder
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Unavailable Parts Recovery Alert */}
      {build.hasUnavailableParts && (
        <div className="mt-5 rounded-2xl border border-[color-mix(in_srgb,var(--status-warn)_45%,transparent)] bg-[color-mix(in_srgb,var(--status-warn)_12%,transparent)] p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-[var(--status-warn)]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {build.unavailableParts.length} component(s) in this saved build
                are currently unavailable
              </p>
              <ul className="mt-2 space-y-1 text-xs text-[var(--text-secondary)]">
                {build.unavailableParts.map((up) => (
                  <li key={`${up.slotCategory}-${up.productId}`}>
                    • <strong>{up.name}</strong> ({up.slotCategory}) —{' '}
                    {up.reason === 'ARCHIVED'
                      ? 'Archived / discontinued'
                      : up.reason === 'OUT_OF_STOCK'
                        ? 'Currently out of stock'
                        : `Only ${up.availableStock} left (needs ${up.requestedQuantity})`}
                  </li>
                ))}
              </ul>
            </div>

            <Button
              size="sm"
              onClick={() => {
                const firstMissingSlot =
                  build.unavailableParts[0]?.slotCategory;
                loadFromSavedBuild(build, { skipUnavailable: true });
                toast.info(
                  'Loaded available parts — pick a compatible replacement!'
                );
                router.push(
                  firstMissingSlot
                    ? `/builder?openSlot=${firstMissingSlot}`
                    : '/builder'
                );
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Swap Compatible Replacement
            </Button>
          </div>
        </div>
      )}

      {/* Parts Breakdown + Power */}
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
        <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden">
          {build.items.map((item) => {
            const catMeta = CATEGORY_METADATA[item.slotCategory];
            const unavailable = !isProductAvailable(
              item.product,
              item.quantity
            );

            return (
              <div
                key={item.id}
                className="flex items-center gap-4 p-4 hover:bg-[var(--bg-elevated)]/60"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-primary)]">
                  <CategoryIcon category={item.slotCategory} />
                </span>
                <img
                  src={
                    item.product.primaryImageUrl ??
                    'https://placehold.co/80x80/28211d/f5efe6?text=Part'
                  }
                  alt={item.product.name}
                  className="h-12 w-12 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {catMeta.shortLabel}
                    {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                  </p>
                  <Link
                    href={`/products/${item.product.slug}`}
                    className="block truncate text-sm font-semibold hover:text-[var(--accent-primary)]"
                  >
                    {item.product.name}
                  </Link>
                </div>
                <div className="text-right">
                  <p className="font-mono-spec text-sm font-bold">
                    {formatPrice(item.product.effectivePrice * item.quantity)}
                  </p>
                  {unavailable ? (
                    <Badge tone="warn" className="text-[10px]">
                      Unavailable
                    </Badge>
                  ) : (
                    <span className="text-[11px] text-[var(--status-ok)]">
                      In Stock
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </Card>

        <div className="space-y-4">
          <WattageMeter
            breakdown={build.compatibility.wattageBreakdown}
            selectedPsuWattage={psuWatts}
          />
          <BuildMerchantOptimizer
            parts={build.items.map((i) => ({
              product: i.product,
              quantity: i.quantity,
            }))}
          />
        </div>
      </div>
    </div>
  );
}
