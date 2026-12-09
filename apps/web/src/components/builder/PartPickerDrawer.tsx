'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  type AnyBuildPart,
  CATEGORY_METADATA,
  type HardwareCategory,
  checkCandidateCompatibility,
} from '@ibuildit/shared';
import {
  Badge,
  Button,
  CategoryIcon,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api-client';
import { formatPrice, isProductAvailable } from '@/lib/format';
import { formatPrice } from '@/lib/format';
import type { ProductDto, ProductListResponse } from '@/lib/types';
import {
  type BuilderSlotsState,
  toBuildPartsInput,
} from '@/stores/useBuilderStore';

export interface PartPickerTarget {
  category: HardwareCategory;
  replaceMultiIndex?: number;
}

export function PartPickerDrawer({
  target,
  builderState,
  onSelect,
  onClose,
}: {
  target: PartPickerTarget | null;
  builderState: BuilderSlotsState;
  onSelect: (product: ProductDto, replaceMultiIndex?: number) => void;
  onClose: () => void;
}) {
  const [compatibleOnly, setCompatibleOnly] = useState(true);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'price_asc' | 'price_desc' | 'name_asc'>(
    'price_asc'
  );

  const category = target?.category;

  const { data, isLoading } = useQuery<ProductListResponse>({
    queryKey: ['builder-picker', category, sort],
    queryFn: () =>
      apiFetch<ProductListResponse>(
        `/products?category=${category}&limit=60&sort=${sort}`
      ),
    enabled: Boolean(category),
  });

  // Prepare baseline build (removing the exact multi-slot item if swapping in-place)
  const baseBuildInput = useMemo(() => {
    if (!target) return toBuildPartsInput(builderState);
    const adjusted: BuilderSlotsState = {
      ...builderState,
      ram:
        target.category === 'RAM' && target.replaceMultiIndex !== undefined
          ? builderState.ram.filter((_, idx) => idx !== target.replaceMultiIndex)
          : builderState.ram,
      storage:
        target.category === 'STORAGE' && target.replaceMultiIndex !== undefined
          ? builderState.storage.filter(
              (_, idx) => idx !== target.replaceMultiIndex
            )
          : builderState.storage,
    };
    return toBuildPartsInput(adjusted);
  }, [builderState, target]);

  const evaluatedCandidates = useMemo(() => {
    const rawItems = data?.items ?? [];
    const q = search.trim().toLowerCase();

    return rawItems
      .filter((prod) => {
        if (!q) return true;
        return (
          prod.name.toLowerCase().includes(q) ||
          prod.brand.toLowerCase().includes(q) ||
          prod.sku.toLowerCase().includes(q)
        );
      })
      .map((product) => {
        const candidatePart: AnyBuildPart = {
          id: product.id,
          name: product.name,
          category: product.category,
          specs: product.specs as never,
          quantity: 1,
        };
        const check = checkCandidateCompatibility(
          candidatePart,
          baseBuildInput,
          { multiSlotMode: 'append' }
        );
        return { product, check };
      });
  }, [data?.items, search, baseBuildInput]);

  if (!target || !category) return null;

  const slotMeta = CATEGORY_METADATA[category];
  const hiddenIncompatibleCount = evaluatedCandidates.filter(
    (c) => !c.check.compatible
  ).length;
  const visibleCandidates = compatibleOnly
    ? evaluatedCandidates.filter((c) => c.check.compatible)
    : evaluatedCandidates;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-primary)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--accent-primary)]">
              <CategoryIcon category={category} className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">Select {slotMeta.label}</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Real-time compatibility verified against your current build
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Controls Bar */}
        <div className="space-y-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold">
              <input
                type="checkbox"
                checked={compatibleOnly}
                onChange={(e) => setCompatibleOnly(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              <span>Compatible Parts Only</span>
              {hiddenIncompatibleCount > 0 && compatibleOnly && (
                <Badge tone="amber" className="font-mono-spec text-[10px]">
                  {hiddenIncompatibleCount} incompatible hidden
                </Badge>
              )}
            </label>

            <select
              value={sort}
              onChange={(e) =>
                setSort(
                  e.target.value as 'price_asc' | 'price_desc' | 'name_asc'
                )
              }
              className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${slotMeta.label.toLowerCase()}...`}
              className="h-9 pl-9 text-xs"
            />
          </div>
        </div>

        {/* Candidate List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))
          ) : visibleCandidates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-10 text-center">
              <p className="text-sm font-semibold">
                No compatible {slotMeta.shortLabel} parts matched
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {compatibleOnly && hiddenIncompatibleCount > 0
                  ? 'Uncheck "Compatible Parts Only" above to inspect why parts conflict with your current slots.'
                  : 'Try clearing your search query.'}
              </p>
              {compatibleOnly && hiddenIncompatibleCount > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-4"
                  onClick={() => setCompatibleOnly(false)}
                >
                  Show All ({evaluatedCandidates.length})
                </Button>
              )}
            </div>
          ) : (
            visibleCandidates.map(({ product, check }) => {
              const outOfStock = !isProductAvailable(product);
              return (
                <div
                  key={product.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    check.compatible
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]'
                      : 'border-[color-mix(in_srgb,var(--status-error)_45%,var(--border-subtle))] bg-[var(--bg-surface)]/70'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <img
                      src={
                        product.primaryImageUrl ??
                        'https://placehold.co/120x120/28211d/f5efe6?text=Part'
                      }
                      alt={product.name}
                      className="h-14 w-14 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">
                          {product.brand}
                        </span>
                        {check.compatible ? (
                          <Badge tone="ok" className="text-[10px]">
                            <CheckCircle2 className="h-3 w-3" /> Compatible
                          </Badge>
                        ) : (
                          <Badge tone="error" className="text-[10px]">
                            <ShieldAlert className="h-3 w-3" /> Incompatible
                          </Badge>
                        )}
                        {outOfStock && (
                          <Badge tone="error" className="text-[10px]">
                            Out of Stock
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-sm font-semibold">
                        {product.name}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="font-mono-spec text-base font-bold text-[var(--text-primary)]">
                        {formatPrice(product.effectivePrice)}
                      </span>
                      <Button
                        size="sm"
                        variant={check.compatible ? 'primary' : 'outline'}
                        onClick={() => {
                          onSelect(product, target.replaceMultiIndex);
                          onClose();
                        }}
                      >
                        Select
                      </Button>
                    </div>
                  </div>

                  {/* Compatibility Conflict or Warning Messages */}
                  {check.errors.length > 0 && (
                    <div className="mt-2.5 space-y-1 rounded-lg bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] px-3 py-2 text-xs text-[var(--status-error)]">
                      {check.errors.map((err) => (
                        <p key={err.code} className="flex items-start gap-1.5">
                          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{err.message}</span>
                        </p>
                      ))}
                    </div>
                  )}

                  {check.compatible && check.warnings.length > 0 && (
                    <div className="mt-2.5 space-y-1 rounded-lg bg-[color-mix(in_srgb,var(--status-warn)_12%,transparent)] px-3 py-2 text-xs text-[var(--status-warn)]">
                      {check.warnings.map((warn) => (
                        <p key={warn.code} className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{warn.message}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
