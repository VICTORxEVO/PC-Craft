'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronRight,
  Package,
  ShoppingBag,
  Truck,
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
import { formatPrice } from '@/lib/format';
import type { BundleDto } from '@/lib/types';
import { useBuilderStore } from '@/stores/useBuilderStore';

export function BundleDetailClient({ slug }: { slug: string }) {
  const router = useRouter();
  const loadFromBundle = useBuilderStore((s) => s.loadFromBundle);

  const { data, isLoading, isError } = useQuery<{ bundle: BundleDto }>({
    queryKey: ['bundle', slug],
    queryFn: () => apiFetch<{ bundle: BundleDto }>(`/bundles/${slug}`),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-80 w-full rounded-3xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Bundle not found"
          description="This curated PC bundle may no longer be active."
          action={
            <Link href="/bundles">
              <Button>Browse All Bundles</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const { bundle } = data;
  const psuItem = bundle.items.find((i) => i.slotCategory === 'PSU');
  const psuWatts = psuItem ? Number(psuItem.product.specs.wattage ?? 0) : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumbs */}
      <nav className="mb-6 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
        <Link href="/" className="hover:text-[var(--accent-primary)]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/bundles" className="hover:text-[var(--accent-primary)]">
          Pre-Built Bundles
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-[var(--text-primary)]">{bundle.name}</span>
      </nav>

      {/* Hero Grid */}
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          <img
            src={bundle.coverImageUrl}
            alt={bundle.name}
            className="aspect-[16/11] w-full object-cover"
          />
        </div>

        <div className="flex flex-col justify-center">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="amber">
              <Package className="h-3.5 w-3.5" /> {bundle.targetTier}
            </Badge>
            <Badge tone="ok">
              <CheckCircle2 className="h-3.5 w-3.5" /> 100% Verified Compatible
            </Badge>
          </div>

          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{bundle.name}</h1>
          <p className="mt-2 text-base font-medium text-[var(--accent-secondary)]">
            {bundle.tagline}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            {bundle.description}
          </p>

          <Card className="mt-6 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div className="flex items-baseline gap-3">
                <span className="font-mono-spec text-3xl font-bold">
                  {formatPrice(bundle.bundlePrice)}
                </span>
                {bundle.savingsAmount > 0 && (
                  <>
                    <span className="font-mono-spec text-base text-[var(--text-secondary)] line-through">
                      {formatPrice(bundle.partsTotal)}
                    </span>
                    <Badge tone="accent" className="font-mono-spec">
                      Save {formatPrice(bundle.savingsAmount)}
                    </Badge>
                  </>
                )}
              </div>
              {bundle.inStock ? (
                <Badge tone="ok" className="font-mono-spec">
                  {bundle.availableStock} available
                </Badge>
              ) : (
                <Badge tone="error">Out of Stock</Badge>
              )}
            </div>

            <div className="mt-5">
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  loadFromBundle(bundle);
                  toast.success(`Loaded ${bundle.name} into PC Builder`);
                  router.push('/builder');
                }}
              >
                <Wrench className="h-4 w-4" />
                Open &amp; Customize in PC Builder
              </Button>
            </div>

            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              Compare every component&apos;s best Moroccan store price below and
              buy directly from SetupGame, UltraPC, PCGamer.ma, AtlasGaming, or
              Iris.ma.
            </p>
          </Card>
        </div>
      </div>

      {/* Included 8 Components + Wattage Meter */}
      <div className="mt-12 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          <h2 className="mb-4 text-xl font-bold">
            Included Hardware ({bundle.items.length} Components)
          </h2>
          <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden">
            {bundle.items.map((item) => {
              const catMeta = CATEGORY_METADATA[item.slotCategory];
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-4 p-4 hover:bg-[var(--bg-elevated)]/60"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-primary)]">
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
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
                      {catMeta.label}
                      {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                    </p>
                    <Link
                      href={`/products/${item.product.slug}`}
                      className="block truncate text-sm font-semibold hover:text-[var(--accent-primary)]"
                    >
                      {item.product.name}
                    </Link>
                  </div>
                  <span className="font-mono-spec text-sm text-[var(--text-secondary)]">
                    {formatPrice(item.product.effectivePrice * item.quantity)}
                  </span>
                </div>
              );
            })}
          </Card>
        </div>

        <div className="space-y-4 lg:mt-11">
          <WattageMeter
            breakdown={bundle.compatibility.wattageBreakdown}
            selectedPsuWattage={psuWatts}
          />
          <BuildMerchantOptimizer
            parts={bundle.items.map((i) => ({
              product: i.product,
              quantity: i.quantity,
            }))}
          />
        </div>
      </div>
    </div>
  );
}
