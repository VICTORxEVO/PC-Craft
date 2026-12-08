'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BUILDER_SLOTS,
  type HardwareCategory,
} from '@ibuildit/shared';
import { ProductCard } from '@/components/product/ProductCard';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  EmptyState,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api-client';
import { cn } from '@/lib/format';
import type { ProductFacetsDto, ProductListResponse } from '@/lib/types';

export function ProductCatalogClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const category = (searchParams.get('category') as HardwareCategory | null) ?? undefined;
  const q = searchParams.get('q') ?? '';
  const brandsParam = searchParams.get('brands') ?? '';
  const selectedBrands = brandsParam ? brandsParam.split(',').filter(Boolean) : [];
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const inStock = searchParams.get('inStock') === 'true';
  const sort = searchParams.get('sort') ?? 'newest';
  const page = Number(searchParams.get('page') ?? '1') || 1;

  // Dynamic JSONB spec params
  const socket = searchParams.get('socket') ?? '';
  const supportedSockets = searchParams.get('supportedSockets') ?? '';
  const memoryType = searchParams.get('memoryType') ?? '';
  const formFactor = searchParams.get('formFactor') ?? '';
  const storageType = searchParams.get('storageType') ?? '';
  const chipsetBrand = searchParams.get('chipsetBrand') ?? '';
  const coolerType = searchParams.get('coolerType') ?? '';
  const minVramGb = searchParams.get('minVramGb') ?? '';
  const minWattage = searchParams.get('minWattage') ?? '';
  const atx3Ready = searchParams.get('atx3Ready') === 'true';

  const updateParams = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === '') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    if (resetPage) {
      next.delete('page');
    }
    const qs = next.toString();
    router.replace(qs ? `/products?${qs}` : '/products', { scroll: false });
  };

  const selectCategory = (nextCat: HardwareCategory | null) => {
    // Clear category-specific spec filters when switching hardware category
    updateParams({
      category: nextCat,
      socket: null,
      supportedSockets: null,
      memoryType: null,
      formFactor: null,
      storageType: null,
      chipsetBrand: null,
      coolerType: null,
      minVramGb: null,
      minWattage: null,
      atx3Ready: null,
      brands: null,
    });
  };

  const clearAllFilters = () => {
    router.replace(category ? `/products?category=${category}` : '/products', {
      scroll: false,
    });
  };

  const queryString = searchParams.toString();

  const { data: productsData, isLoading: productsLoading } =
    useQuery<ProductListResponse>({
      queryKey: ['products', queryString],
      queryFn: () =>
        apiFetch<ProductListResponse>(
          `/products${queryString ? `?${queryString}` : ''}`
        ),
    });

  const { data: facets } = useQuery<ProductFacetsDto>({
    queryKey: ['products', 'facets', category ?? 'ALL'],
    queryFn: () =>
      apiFetch<ProductFacetsDto>(
        `/products/facets${category ? `?category=${category}` : ''}`
      ),
  });

  const toggleBrand = (brand: string) => {
    const next = selectedBrands.includes(brand)
      ? selectedBrands.filter((b) => b !== brand)
      : [...selectedBrands, brand];
    updateParams({ brands: next.length > 0 ? next.join(',') : null });
  };

  const categoryCountMap = new Map(
    (facets?.categories ?? []).map((c) => [c.value, c.count])
  );

  const hasActiveFilters = Boolean(
    q ||
      selectedBrands.length > 0 ||
      minPrice ||
      maxPrice ||
      inStock ||
      socket ||
      supportedSockets ||
      memoryType ||
      formFactor ||
      storageType ||
      chipsetBrand ||
      coolerType ||
      minVramGb ||
      minWattage ||
      atx3Ready
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Category Tabs */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <Badge tone="amber" className="mb-2">
            Hardware Catalog
          </Badge>
          <h1 className="text-3xl font-bold sm:text-4xl">
            {category
              ? BUILDER_SLOTS.find((s) => s.category === category)?.label
              : 'All PC Components'}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Filter by live technical specs powered by PostgreSQL JSONB indexing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            className="lg:hidden"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </Button>

          <select
            value={sort}
            onChange={(e) => updateParams({ sort: e.target.value })}
            aria-label="Sort products"
            className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating_desc">Highest Rated</option>
            <option value="name_asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      {/* Category Pill Bar */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => selectCategory(null)}
          className={cn(
            'shrink-0 cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors',
            !category
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          )}
        >
          All Parts
        </button>
        {BUILDER_SLOTS.map((slot) => {
          const active = category === slot.category;
          const count = categoryCountMap.get(slot.category);
          return (
            <button
              key={slot.category}
              type="button"
              onClick={() => selectCategory(slot.category)}
              className={cn(
                'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors',
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              <CategoryIcon category={slot.category} className="h-3.5 w-3.5" />
              {slot.shortLabel}
              {count !== undefined && (
                <span className="font-mono-spec opacity-75">({count})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Split: Filter Sidebar + Product Grid */}
      <div className="mt-6 grid gap-8 lg:grid-cols-[270px_1fr]">
        {/* Sidebar */}
        <aside
          className={cn(
            'space-y-5',
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          )}
        >
          <Card className="space-y-5 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Spec Filters</h2>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text-secondary)]" />
              <Input
                value={q}
                onChange={(e) => updateParams({ q: e.target.value })}
                placeholder="Filter by keyword..."
                className="pl-9 text-xs"
              />
            </div>

            {/* In Stock Toggle */}
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium">
              <span>In Stock Only</span>
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) =>
                  updateParams({ inStock: e.target.checked ? 'true' : null })
                }
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
            </label>

            {/* Price Range */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Price Range ($)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  min={0}
                  placeholder={facets ? `${Math.floor(facets.priceRange.min)}` : 'Min'}
                  value={minPrice}
                  onChange={(e) => updateParams({ minPrice: e.target.value })}
                  className="font-mono-spec h-9 text-xs"
                />
                <Input
                  type="number"
                  min={0}
                  placeholder={facets ? `${Math.ceil(facets.priceRange.max)}` : 'Max'}
                  value={maxPrice}
                  onChange={(e) => updateParams({ maxPrice: e.target.value })}
                  className="font-mono-spec h-9 text-xs"
                />
              </div>
            </div>

            {/* Dynamic Spec Filters based on category / facets */}
            {(!category ||
              category === 'CPU' ||
              category === 'MOTHERBOARD') &&
              facets &&
              facets.specs.sockets.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    CPU Socket
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {facets.specs.sockets.map((b) => {
                      const active = socket === b.value;
                      return (
                        <button
                          key={b.value}
                          type="button"
                          onClick={() =>
                            updateParams({ socket: active ? null : b.value })
                          }
                          className={cn(
                            'font-mono-spec cursor-pointer rounded-lg border px-2.5 py-1 text-xs transition-colors',
                            active
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          )}
                        >
                          {b.value}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            {category === 'CPU_COOLER' && facets && (
              <>
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Cooler Type
                  </p>
                  <div className="flex gap-1.5">
                    {(['AIR', 'AIO'] as const).map((ct) => (
                      <button
                        key={ct}
                        type="button"
                        onClick={() =>
                          updateParams({
                            coolerType: coolerType === ct ? null : ct,
                          })
                        }
                        className={cn(
                          'flex-1 cursor-pointer rounded-lg border py-1.5 text-xs font-medium',
                          coolerType === ct
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                        )}
                      >
                        {ct}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Supported Socket
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(['AM5', 'AM4', 'LGA1700', 'LGA1851'] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() =>
                          updateParams({
                            supportedSockets:
                              supportedSockets === s ? null : s,
                          })
                        }
                        className={cn(
                          'font-mono-spec cursor-pointer rounded-lg border px-2.5 py-1 text-xs',
                          supportedSockets === s
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {(!category ||
              category === 'CPU' ||
              category === 'MOTHERBOARD' ||
              category === 'RAM') &&
              facets &&
              facets.specs.memoryTypes.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Memory Type
                  </p>
                  <div className="flex gap-1.5">
                    {facets.specs.memoryTypes.map((mt) => (
                      <button
                        key={mt.value}
                        type="button"
                        onClick={() =>
                          updateParams({
                            memoryType:
                              memoryType === mt.value ? null : mt.value,
                          })
                        }
                        className={cn(
                          'font-mono-spec flex-1 cursor-pointer rounded-lg border py-1.5 text-xs font-medium',
                          memoryType === mt.value
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                        )}
                      >
                        {mt.value}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {(category === 'MOTHERBOARD' || category === 'CASE') &&
              facets &&
              facets.specs.formFactors.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Form Factor
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {facets.specs.formFactors.map((ff) => (
                      <button
                        key={ff.value}
                        type="button"
                        onClick={() =>
                          updateParams({
                            formFactor:
                              formFactor === ff.value ? null : ff.value,
                          })
                        }
                        className={cn(
                          'font-mono-spec cursor-pointer rounded-lg border px-2.5 py-1 text-xs',
                          formFactor === ff.value
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                        )}
                      >
                        {ff.value.replaceAll('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {category === 'STORAGE' && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Drive Type
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(['NVME_M2', 'SATA_SSD', 'HDD_35'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        updateParams({
                          storageType: storageType === st ? null : st,
                        })
                      }
                      className={cn(
                        'font-mono-spec cursor-pointer rounded-lg border px-2.5 py-1 text-xs',
                        storageType === st
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                      )}
                    >
                      {st.replaceAll('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {category === 'GPU' && (
              <>
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    GPU Brand
                  </p>
                  <div className="flex gap-1.5">
                    {(['NVIDIA', 'AMD'] as const).map((cb) => (
                      <button
                        key={cb}
                        type="button"
                        onClick={() =>
                          updateParams({
                            chipsetBrand: chipsetBrand === cb ? null : cb,
                          })
                        }
                        className={cn(
                          'flex-1 cursor-pointer rounded-lg border py-1.5 text-xs font-medium',
                          chipsetBrand === cb
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                        )}
                      >
                        {cb}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Minimum VRAM
                  </p>
                  <div className="flex gap-1.5">
                    {['8', '12', '16'].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() =>
                          updateParams({ minVramGb: minVramGb === v ? null : v })
                        }
                        className={cn(
                          'font-mono-spec flex-1 cursor-pointer rounded-lg border py-1.5 text-xs',
                          minVramGb === v
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                        )}
                      >
                        {v}GB+
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {category === 'PSU' && (
              <>
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Minimum Wattage
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {['650', '750', '850', '1000'].map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() =>
                          updateParams({
                            minWattage: minWattage === w ? null : w,
                          })
                        }
                        className={cn(
                          'font-mono-spec cursor-pointer rounded-lg border py-1.5 text-xs',
                          minWattage === w
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                        )}
                      >
                        {w}W+
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium">
                  <span>ATX 3.0 / 12VHPWR</span>
                  <input
                    type="checkbox"
                    checked={atx3Ready}
                    onChange={(e) =>
                      updateParams({
                        atx3Ready: e.target.checked ? 'true' : null,
                      })
                    }
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                </label>
              </>
            )}

            {/* Brands */}
            {facets && facets.brands.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Brands
                </p>
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {facets.brands.map((b) => (
                    <label
                      key={b.value}
                      className="flex cursor-pointer items-center justify-between text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedBrands.includes(b.value)}
                          onChange={() => toggleBrand(b.value)}
                          className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                        />
                        {b.value}
                      </span>
                      <span className="font-mono-spec text-[11px] opacity-70">
                        {b.count}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </aside>

        {/* Product Results Grid */}
        <div>
          <div className="mb-4 flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>
              {productsData
                ? `Showing ${productsData.items.length} of ${productsData.pagination.total} components`
                : 'Loading hardware catalog...'}
            </span>
          </div>

          {productsLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-88 w-full rounded-2xl" />
              ))}
            </div>
          ) : productsData && productsData.items.length > 0 ? (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {productsData.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination */}
              {productsData.pagination.totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() =>
                      updateParams({ page: String(page - 1) }, false)
                    }
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </Button>
                  <span className="font-mono-spec px-3 text-xs text-[var(--text-secondary)]">
                    Page {productsData.pagination.page} /{' '}
                    {productsData.pagination.totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page >= productsData.pagination.totalPages}
                    onClick={() =>
                      updateParams({ page: String(page + 1) }, false)
                    }
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              title="No matching PC hardware found"
              description="Try loosening one of your spec filters or clearing the search query to explore more components."
              action={
                <Button variant="secondary" onClick={clearAllFilters}>
                  Clear All Filters
                </Button>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
