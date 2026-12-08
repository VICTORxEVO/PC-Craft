'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Package,
  ShoppingBag,
  Wrench,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api-client';
import { cn, formatPrice, formatWattage } from '@/lib/format';
import type { BundleDto } from '@/lib/types';
import { useBuilderStore } from '@/stores/useBuilderStore';

const TIERS = [
  'All',
  '1080p Gaming',
  '1440p Enthusiast',
  '4K Ultra',
  'Workstation',
] as const;

export default function BundlesPage() {
  const router = useRouter();
  const [selectedTier, setSelectedTier] = useState<string>('All');
  const loadFromBundle = useBuilderStore((s) => s.loadFromBundle);

  const { data, isLoading } = useQuery<{ items: BundleDto[] }>({
    queryKey: ['bundles', selectedTier],
    queryFn: () =>
      apiFetch<{ items: BundleDto[] }>(
        `/bundles${selectedTier !== 'All' ? `?targetTier=${encodeURIComponent(selectedTier)}` : ''}`
      ),
  });

  const bundles = data?.items ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <Badge tone="amber" className="mb-2">
          Curated & Pre-Verified Rigs
        </Badge>
        <h1 className="text-3xl font-bold sm:text-4xl">Pre-Built PC Bundles</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Every bundle is verified for 100% socket, clearance, and thermal
          compatibility—with instant bundle savings or 1-click customization in
          our PC Builder.
        </p>
      </div>

      {/* Tier Filter Pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        {TIERS.map((tier) => {
          const active = selectedTier === tier;
          return (
            <button
              key={tier}
              type="button"
              onClick={() => setSelectedTier(tier)}
              className={cn(
                'cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors',
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              {tier}
            </button>
          );
        })}
      </div>

      {/* Bundles Grid */}
      {isLoading ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-104 w-full rounded-2xl" />
          ))}
        </div>
      ) : bundles.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No bundles in this tier yet"
            description="Try selecting All tiers or build your own custom rig from scratch."
            action={
              <Button variant="secondary" onClick={() => setSelectedTier('All')}>
                Show All Bundles
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {bundles.map((bundle) => (
            <Card
              key={bundle.id}
              className="flex flex-col overflow-hidden transition-all hover:border-[var(--accent-secondary)]"
            >
              <Link
                href={`/bundles/${bundle.slug}`}
                className="relative block aspect-[16/9] overflow-hidden bg-[var(--bg-elevated)]"
              >
                <img
                  src={bundle.coverImageUrl}
                  alt={bundle.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                  <Badge tone="amber">
                    <Package className="h-3.5 w-3.5" /> {bundle.targetTier}
                  </Badge>
                  {bundle.savingsAmount > 0 && (
                    <Badge tone="accent" className="font-mono-spec">
                      Save {formatPrice(bundle.savingsAmount)} (
                      {bundle.savingsPercent}% OFF)
                    </Badge>
                  )}
                </div>
              </Link>

              <div className="flex flex-1 flex-col p-6">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge tone="ok" className="font-mono-spec">
                    <CheckCircle2 className="h-3 w-3" /> 100% Compatible
                  </Badge>
                  <Badge tone="default" className="font-mono-spec">
                    <Zap className="h-3 w-3 text-[var(--accent-secondary)]" />
                    {formatWattage(bundle.estimatedWattage)}
                  </Badge>
                  {bundle.inStock ? (
                    <span className="font-mono-spec text-[var(--status-ok)]">
                      {bundle.availableStock} build(s) ready
                    </span>
                  ) : (
                    <Badge tone="error">Out of Stock</Badge>
                  )}
                </div>

                <Link
                  href={`/bundles/${bundle.slug}`}
                  className="mt-3 text-xl font-bold hover:text-[var(--accent-primary)]"
                >
                  {bundle.name}
                </Link>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {bundle.tagline}
                </p>

                {/* Highlight 4 Core Parts */}
                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                  {bundle.items
                    .filter((i) =>
                      ['CPU', 'GPU', 'RAM', 'CASE'].includes(i.slotCategory)
                    )
                    .slice(0, 4)
                    .map((item) => (
                      <div key={item.id} className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase text-[var(--accent-secondary)]">
                          {item.slotCategory}
                        </span>
                        <span className="block truncate font-medium">
                          {item.product.name}
                        </span>
                      </div>
                    ))}
                </div>

                <div className="mt-auto pt-5">
                  <div className="flex items-baseline justify-between">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono-spec text-2xl font-bold">
                        {formatPrice(bundle.bundlePrice)}
                      </span>
                      {bundle.savingsAmount > 0 && (
                        <span className="font-mono-spec text-sm text-[var(--text-secondary)] line-through">
                          {formatPrice(bundle.partsTotal)}
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/bundles/${bundle.slug}`}
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                    >
                      Full 8-part spec →
                    </Link>
                  </div>

                  <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                    <Link href={`/bundles/${bundle.slug}`}>
                      <Button className="w-full">Compare Stores</Button>
                    </Link>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        loadFromBundle(bundle);
                        toast.success(
                          `Loaded ${bundle.name} into PC Builder for customization`
                        );
                        router.push('/builder');
                      }}
                    >
                      <Wrench className="h-4 w-4 text-[var(--accent-primary)]" />
                      Customize in Builder
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
