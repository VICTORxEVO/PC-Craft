'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Package,
  ShieldCheck,
  Sparkles,
  Store,
  Wrench,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { BUILDER_SLOTS } from '@ibuildit/shared';
import { ProductCard } from '@/components/product/ProductCard';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  Skeleton,
} from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api-client';
import { formatPrice, formatWattage } from '@/lib/format';
import type { BundleDto, ProductListResponse } from '@/lib/types';
import { useBuilderStore } from '@/stores/useBuilderStore';

export default function HomePage() {
  const router = useRouter();
  const loadFromBundle = useBuilderStore((s) => s.loadFromBundle);

  const { data: featuredProducts, isLoading: loadingProducts } =
    useQuery<ProductListResponse>({
      queryKey: ['home', 'featured-products'],
      queryFn: () =>
        apiFetch<ProductListResponse>('/products?isFeatured=true&limit=6'),
    });

  const { data: featuredBundles, isLoading: loadingBundles } = useQuery<{
    items: BundleDto[];
  }>({
    queryKey: ['home', 'featured-bundles'],
    queryFn: () => apiFetch<{ items: BundleDto[] }>('/bundles?featured=true'),
  });

  return (
    <div>
      {/* Warm Editorial Hero */}
      <section className="warm-hero-glow border-b border-[var(--border-subtle)]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-3xl">
            <Badge tone="amber" className="mb-4">
              <Sparkles className="h-3.5 w-3.5" />
              Morocco PC Hardware Price &amp; Stock Comparator
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">
              Compare Moroccan PC Prices.{' '}
              <span className="text-[var(--accent-primary)]">
                Build Smarter.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Compare real-time prices in MAD and stock availability across
              SetupGame, UltraPC, PCGamer.ma, AtlasGaming, and Iris.ma—and
              assemble an 8-slot custom PC checked live for compatibility and
              wattage.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/builder">
                <Button size="lg">
                  <Wrench className="h-4 w-4" />
                  Launch PC Builder
                </Button>
              </Link>
              <Link href="/products">
                <Button size="lg" variant="secondary">
                  Browse 8 Categories
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/bundles">
                <Button size="lg" variant="ghost">
                  Explore Curated Bundles
                </Button>
              </Link>
            </div>
          </div>

          {/* Value Pillars */}
          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            <Card className="flex items-start gap-3.5 bg-[var(--bg-surface)]/80 p-4 backdrop-blur-xs">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--status-ok)]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">
                  20 Real-Time Hardware Checks
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Sockets, DDR4/DDR5, GPU length, 3.5&quot; drive bays, AIO
                  radiator clearance & ATX 3.0 warnings.
                </p>
              </div>
            </Card>
            <Card className="flex items-start gap-3.5 bg-[var(--bg-surface)]/80 p-4 backdrop-blur-xs">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-secondary)]">
                <Zap className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Live Wattage & PSU Math</h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Instant transient-spike headroom calculation as you swap CPUs
                  and graphics cards.
                </p>
              </div>
            </Card>
            <Card className="flex items-start gap-3.5 bg-[var(--bg-surface)]/80 p-4 backdrop-blur-xs">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-primary)]">
                <Store className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">
                  Moroccan Store Price Comparison
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Compare live MAD prices and stock across Moroccan retailers,
                  then buy directly from the store with the best offer.
                </p>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* 8-Category Hardware Grid */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
              Shop By Component
            </p>
            <h2 className="mt-1 text-2xl font-bold sm:text-3xl">
              8 Core PC Categories
            </h2>
          </div>
          <Link
            href="/products"
            className="text-sm font-semibold text-[var(--accent-primary)] hover:underline"
          >
            View full catalog →
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          {BUILDER_SLOTS.map((slot) => (
            <Link
              key={slot.category}
              href={`/products?category=${slot.category}`}
              className="group flex items-center gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-all hover:-translate-y-0.5 hover:border-[var(--accent-primary)]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-primary)] transition-colors group-hover:bg-[var(--accent-primary)] group-hover:text-white">
                <CategoryIcon category={slot.category} className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {slot.shortLabel}
                </p>
                <p className="truncate text-xs text-[var(--text-secondary)]">
                  {slot.label}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Curated Pre-Built Bundles */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
              Pre-Verified & Discounted
            </p>
            <h2 className="mt-1 text-2xl font-bold sm:text-3xl">
              Curated Pre-Built Bundles
            </h2>
          </div>
          <Link
            href="/bundles"
            className="text-sm font-semibold text-[var(--accent-primary)] hover:underline"
          >
            All bundles →
          </Link>
        </div>

        {loadingBundles ? (
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-96 w-full rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {(featuredBundles?.items ?? []).slice(0, 3).map((bundle) => (
              <Card
                key={bundle.id}
                className="flex flex-col overflow-hidden transition-all hover:border-[var(--accent-secondary)]"
              >
                <Link
                  href={`/bundles/${bundle.slug}`}
                  className="relative block aspect-[16/10] overflow-hidden bg-[var(--bg-elevated)]"
                >
                  <img
                    src={bundle.coverImageUrl}
                    alt={bundle.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-3 top-3 flex gap-1.5">
                    <Badge tone="amber">
                      <Package className="h-3 w-3" /> {bundle.targetTier}
                    </Badge>
                    <Badge tone="accent" className="font-mono-spec">
                      Save {formatPrice(bundle.savingsAmount)}
                    </Badge>
                  </div>
                </Link>
                <div className="flex flex-1 flex-col p-5">
                  <Link
                    href={`/bundles/${bundle.slug}`}
                    className="text-lg font-bold hover:text-[var(--accent-primary)]"
                  >
                    {bundle.name}
                  </Link>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {bundle.tagline}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <Badge tone="ok" className="font-mono-spec">
                      <CheckCircle2 className="h-3 w-3" /> 100% Compatible
                    </Badge>
                    <Badge tone="default" className="font-mono-spec">
                      <Zap className="h-3 w-3 text-[var(--accent-secondary)]" />
                      {formatWattage(bundle.estimatedWattage)}
                    </Badge>
                  </div>
                  <div className="mt-auto pt-5">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono-spec text-2xl font-bold">
                        {formatPrice(bundle.bundlePrice)}
                      </span>
                      <span className="font-mono-spec text-xs text-[var(--text-secondary)] line-through">
                        {formatPrice(bundle.partsTotal)}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Link href={`/bundles/${bundle.slug}`}>
                        <Button size="sm" className="w-full">
                          Compare Stores
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          loadFromBundle(bundle);
                          toast.success(`Loaded ${bundle.name} into Builder`);
                          router.push('/builder');
                        }}
                      >
                        Customize
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Featured Hardware Parts */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
              Enthusiast Picks
            </p>
            <h2 className="mt-1 text-2xl font-bold sm:text-3xl">
              Featured Components
            </h2>
          </div>
          <Link
            href="/products"
            className="text-sm font-semibold text-[var(--accent-primary)] hover:underline"
          >
            Shop all 48 parts →
          </Link>
        </div>

        {loadingProducts ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-88 w-full rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(featuredProducts?.items ?? []).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
