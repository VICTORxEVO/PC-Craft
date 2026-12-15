'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Layers,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  type AnyBuildPart,
  BUILDER_SLOTS,
  CreateBundleInputSchema,
  type HardwareCategory,
  type ProductImageInput,
  evaluateBuildCompatibility,
} from '@ibuildit/shared';
import { DualImageUploader } from '@/components/admin/DualImageUploader';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatPrice, formatWattage } from '@/lib/format';
import type { BundleDto, ProductDto, ProductListResponse } from '@/lib/types';

interface SelectedSlotEntry {
  productId: string;
  quantity: number;
}

interface BundleComposerClientProps {
  mode: 'create' | 'edit';
  initialBundle?: BundleDto;
}

export function BundleComposerClient({
  mode,
  initialBundle,
}: BundleComposerClientProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [name, setName] = useState(initialBundle?.name ?? '');
  const [tagline, setTagline] = useState(initialBundle?.tagline ?? '');
  const [targetTier, setTargetTier] = useState(
    initialBundle?.targetTier ?? '1440p Pro Gaming'
  );
  const [description, setDescription] = useState(
    initialBundle?.description ?? ''
  );
  const [bundlePrice, setBundlePrice] = useState(
    initialBundle ? String(initialBundle.bundlePrice) : ''
  );
  const [isFeatured, setIsFeatured] = useState(
    initialBundle?.isFeatured ?? false
  );
  const [isActive, setIsActive] = useState(initialBundle?.isActive ?? true);

  const [coverImages, setCoverImages] = useState<ProductImageInput[]>(
    initialBundle
      ? [
          {
            url: initialBundle.coverImageUrl,
            storageProvider: initialBundle.imageProvider ?? 'EXTERNAL_URL',
            storageKey: initialBundle.imageStorageKey ?? null,
            altText: initialBundle.name,
            isPrimary: true,
            sortOrder: 0,
          },
        ]
      : []
  );

  const [selectedBySlot, setSelectedBySlot] = useState<
    Partial<Record<HardwareCategory, SelectedSlotEntry[]>>
  >(() => {
    if (!initialBundle) return {};
    const map: Partial<Record<HardwareCategory, SelectedSlotEntry[]>> = {};
    for (const item of initialBundle.items) {
      map[item.slotCategory] = [
        ...(map[item.slotCategory] ?? []),
        {
          productId: item.product.id,
          quantity: item.quantity,
        },
      ];
    }
    return map;
  });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const { data: productsData, isLoading: isLoadingCatalog } =
    useQuery<ProductListResponse>({
      queryKey: ['admin', 'bundle-composer-catalog'],
      queryFn: () =>
        apiFetch<ProductListResponse>('/products?limit=100&sort=name_asc'),
      staleTime: 30_000,
    });

  const productsByCategory = useMemo(() => {
    const grouped: Record<HardwareCategory, ProductDto[]> = {
      CPU: [],
      CPU_COOLER: [],
      MOTHERBOARD: [],
      RAM: [],
      STORAGE: [],
      GPU: [],
      CASE: [],
      PSU: [],
    };
    for (const p of productsData?.items ?? []) {
      grouped[p.category].push(p);
    }
    return grouped;
  }, [productsData]);

  const productById = useMemo(() => {
    const map = new Map<string, ProductDto>();
    for (const p of productsData?.items ?? []) {
      map.set(p.id, p);
    }
    for (const item of initialBundle?.items ?? []) {
      if (!map.has(item.product.id)) {
        map.set(item.product.id, item.product);
      }
    }
    return map;
  }, [productsData, initialBundle]);

  const { selectedItemsPayload, partsTotal, compatibility } = useMemo(() => {
    const itemsPayload: Array<{
      productId: string;
      slotCategory: HardwareCategory;
      quantity: number;
    }> = [];
    const buildParts: AnyBuildPart[] = [];
    let totalCents = 0;

    for (const slot of BUILDER_SLOTS) {
      const entries = selectedBySlot[slot.category] ?? [];
      for (const entry of entries) {
        if (!entry?.productId) continue;
        const prod = productById.get(entry.productId);
        if (!prod) continue;

        itemsPayload.push({
          productId: prod.id,
          slotCategory: slot.category,
          quantity: entry.quantity,
        });

        totalCents += Math.round(prod.effectivePrice * 100) * entry.quantity;
        buildParts.push({
          id: prod.id,
          name: prod.name,
          category: prod.category,
          specs: prod.specs as never,
          quantity: entry.quantity,
        });
      }
    }

    return {
      selectedItemsPayload: itemsPayload,
      partsTotal: totalCents / 100,
      compatibility: evaluateBuildCompatibility(buildParts),
    };
  }, [selectedBySlot, productById]);

  const numericBundlePrice = Number(bundlePrice) || 0;
  const savingsAmount = Math.max(0, partsTotal - numericBundlePrice);
  const savingsPercent =
    partsTotal > 0 ? Math.round((savingsAmount / partsTotal) * 100) : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (selectedItemsPayload.length === 0) {
      setErrorMsg('Select at least one hardware component for this bundle.');
      return;
    }

    if (!compatibility.isCompatible) {
      setErrorMsg(
        `Resolve compatibility errors first: ${compatibility.errors[0]?.message ?? 'Incompatible parts'}`
      );
      return;
    }

    const cover = coverImages[0];
    if (!cover?.url) {
      setErrorMsg('Attach or upload a cover image for this bundle.');
      return;
    }

    const parsed = CreateBundleInputSchema.safeParse({
      name: name.trim(),
      tagline: tagline.trim(),
      description: description.trim(),
      targetTier: targetTier.trim(),
      bundlePrice: numericBundlePrice,
      coverImageUrl: cover.url,
      imageProvider: cover.storageProvider,
      imageStorageKey: cover.storageKey ?? null,
      isFeatured,
      isActive,
      items: selectedItemsPayload,
    });

    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const msg = `${first?.path.join('.') || 'Bundle'}: ${first?.message ?? 'Invalid input'}`;
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    setIsSaving(true);
    try {
      if (mode === 'create') {
        await apiFetch<{ bundle: BundleDto }>('/bundles', {
          method: 'POST',
          body: parsed.data,
        });
        toast.success(`Published bundle "${parsed.data.name}"`);
      } else if (initialBundle) {
        await apiFetch<{ bundle: BundleDto }>(
          `/bundles/${encodeURIComponent(initialBundle.id)}`,
          {
            method: 'PATCH',
            body: parsed.data,
          }
        );
        toast.success(`Updated bundle "${parsed.data.name}"`);
      }

      await queryClient.invalidateQueries({ queryKey: ['admin', 'bundles'] });
      router.push('/admin/bundles');
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Failed to save bundle';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/bundles"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Bundles
          </Link>
          <h1 className="font-display mt-1.5 text-2xl font-bold">
            {mode === 'create'
              ? 'Visual Pre-Built Bundle Composer'
              : `Edit Bundle: ${initialBundle?.name}`}
          </h1>
        </div>
        <Button type="submit" disabled={isSaving || !compatibility.isCompatible}>
          <Save className="h-4 w-4" />
          {isSaving
            ? 'Saving...'
            : mode === 'create'
              ? 'Publish Bundle'
              : 'Save Bundle'}
        </Button>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--status-error)_45%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] p-4 text-xs text-[var(--status-error)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Metadata, Cover, & 8-Slot Part Selector */}
        <div className="space-y-6 xl:col-span-8">
          <Card className="space-y-4 p-6">
            <h2 className="font-display text-base font-bold">
              Bundle Details & Pricing
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Bundle Name *
                </label>
                <Input
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Obsidian 1440p Thermal Rig"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Target Tier *
                </label>
                <Input
                  required
                  value={targetTier}
                  onChange={(e) => setTargetTier(e.target.value)}
                  placeholder="1440p Pro Gaming / 4K Creator"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">
                  Tagline *
                </label>
                <Input
                  required
                  minLength={4}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Whisper-quiet Ryzen X3D + RTX 4070 Super tuned for 1440p Ultra"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Discounted Bundle Price (USD) *
                </label>
                <Input
                  required
                  type="number"
                  step="0.01"
                  min="1"
                  value={bundlePrice}
                  onChange={(e) => setBundlePrice(e.target.value)}
                  placeholder={
                    partsTotal > 0
                      ? String(Math.round(partsTotal * 0.92))
                      : '1699.00'
                  }
                />
              </div>
              <div className="flex flex-wrap items-end gap-4 pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                  Active
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                  Featured
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">
                  Description *
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Explain the target workloads, airflow profile, and upgrade path..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <h2 className="font-display text-base font-bold">
              Bundle Cover Photo
            </h2>
            <DualImageUploader
              images={coverImages}
              onChange={(next) => setCoverImages(next.slice(-1))}
              folder="bundles"
            />
          </Card>

          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[var(--accent-primary)]" />
                <h2 className="font-display text-base font-bold">
                  8-Slot Hardware Composition
                </h2>
              </div>
              <Badge tone="accent" className="font-mono-spec">
                {selectedItemsPayload.length} / 8 slots
              </Badge>
            </div>

            {isLoadingCatalog ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : (
              <div className="space-y-3">
                {BUILDER_SLOTS.map((slot) => {
                  const options = productsByCategory[slot.category];
                  const entries = selectedBySlot[slot.category] ?? [];
                  const canMulti =
                    slot.category === 'RAM' || slot.category === 'STORAGE';
                  const rows =
                    entries.length > 0
                      ? entries
                      : [{ productId: '', quantity: 1 }];

                  return (
                    <div
                      key={slot.category}
                      className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[var(--accent-primary)]">
                            <CategoryIcon category={slot.category} />
                          </span>
                          <span className="text-xs font-semibold">
                            {slot.shortLabel}
                          </span>
                        </div>
                        {canMulti && rows.length < slot.maxItems && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedBySlot((prev) => ({
                                ...prev,
                                [slot.category]: [
                                  ...(prev[slot.category] ?? [
                                    { productId: '', quantity: 1 },
                                  ]),
                                  { productId: '', quantity: 1 },
                                ],
                              }));
                            }}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add {slot.shortLabel}
                          </Button>
                        )}
                      </div>

                      <div className="space-y-2">
                        {rows.map((selected, rowIndex) => (
                          <div
                            key={`${slot.category}-${rowIndex}`}
                            className="grid gap-2 sm:grid-cols-12 sm:items-center"
                          >
                            <div
                              className={
                                canMulti
                                  ? rows.length > 1
                                    ? 'sm:col-span-9'
                                    : 'sm:col-span-10'
                                  : 'sm:col-span-12'
                              }
                            >
                              <select
                                value={selected?.productId ?? ''}
                                onChange={(e) => {
                                  const pid = e.target.value;
                                  setSelectedBySlot((prev) => {
                                    const current = [
                                      ...(prev[slot.category] ?? [
                                        { productId: '', quantity: 1 },
                                      ]),
                                    ];
                                    if (!pid) {
                                      current.splice(rowIndex, 1);
                                    } else {
                                      current[rowIndex] = {
                                        productId: pid,
                                        quantity:
                                          current[rowIndex]?.quantity ?? 1,
                                      };
                                    }
                                    const next = { ...prev };
                                    if (current.length === 0) {
                                      delete next[slot.category];
                                    } else {
                                      next[slot.category] = current;
                                    }
                                    return next;
                                  });
                                }}
                                className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                              >
                                <option value="">— Empty slot —</option>
                                {options.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} — {formatPrice(p.effectivePrice)} (
                                    {p.stock} in stock)
                                  </option>
                                ))}
                              </select>
                            </div>

                            {canMulti && (
                              <div className="sm:col-span-2">
                                <Input
                                  type="number"
                                  min={1}
                                  max={4}
                                  disabled={!selected?.productId}
                                  value={selected?.quantity ?? 1}
                                  onChange={(e) => {
                                    const qty = Math.max(
                                      1,
                                      Math.min(
                                        4,
                                        parseInt(e.target.value, 10) || 1
                                      )
                                    );
                                    setSelectedBySlot((prev) => {
                                      const current = [
                                        ...(prev[slot.category] ?? []),
                                      ];
                                      const cur = current[rowIndex];
                                      if (!cur) return prev;
                                      current[rowIndex] = {
                                        ...cur,
                                        quantity: qty,
                                      };
                                      return {
                                        ...prev,
                                        [slot.category]: current,
                                      };
                                    });
                                  }}
                                  className="h-9 text-center text-xs"
                                />
                              </div>
                            )}

                            {canMulti && rows.length > 1 && (
                              <div className="flex justify-end sm:col-span-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Remove ${slot.shortLabel} row`}
                                  onClick={() => {
                                    setSelectedBySlot((prev) => {
                                      const current = [
                                        ...(prev[slot.category] ?? []),
                                      ];
                                      current.splice(rowIndex, 1);
                                      const next = { ...prev };
                                      if (current.length === 0) {
                                        delete next[slot.category];
                                      } else {
                                        next[slot.category] = current;
                                      }
                                      return next;
                                    });
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-[var(--status-error)]" />
                                </Button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Right: Live Margin & Compatibility Preview */}
        <div className="xl:col-span-4">
          <Card className="sticky top-24 space-y-5 p-6">
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
              <Layers className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="font-display text-base font-bold">
                Live Margin & Compatibility
              </h2>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  Sum of Parts
                </span>
                <span className="font-mono-spec font-semibold">
                  {formatPrice(partsTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  Bundle Price
                </span>
                <span className="font-mono-spec font-bold text-[var(--accent-primary)]">
                  {formatPrice(numericBundlePrice)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2.5">
                <span className="font-semibold text-[var(--status-ok)]">
                  Customer Savings
                </span>
                <span className="font-mono-spec font-bold text-[var(--status-ok)]">
                  {formatPrice(savingsAmount)} ({savingsPercent}%)
                </span>
              </div>
            </div>

            {partsTotal > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {[5, 8, 10].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() =>
                      setBundlePrice(
                        (partsTotal * (1 - pct / 100)).toFixed(2)
                      )
                    }
                    className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium hover:border-[var(--accent-primary)]"
                  >
                    <Sparkles className="mr-1 inline h-3 w-3 text-[var(--accent-secondary)]" />
                    Set -{pct}%
                  </button>
                ))}
              </div>
            )}

            {/* Wattage */}
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <Zap className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                Est. System Load
              </span>
              <span className="font-mono-spec font-semibold">
                {formatWattage(
                  compatibility.wattageBreakdown.estimatedTotalWatts
                )}{' '}
                / Rec.{' '}
                {formatWattage(
                  compatibility.wattageBreakdown.recommendedPsuWatts
                )}
              </span>
            </div>

            {/* Compatibility Status */}
            <div className="space-y-2">
              {compatibility.isCompatible ? (
                <div className="flex items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--status-ok)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-ok)_10%,transparent)] p-3 text-xs font-semibold text-[var(--status-ok)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  All selected components are compatible!
                </div>
              ) : (
                <div className="space-y-1.5 rounded-xl border border-[color-mix(in_srgb,var(--status-error)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] p-3 text-xs text-[var(--status-error)]">
                  <p className="font-semibold">
                    {compatibility.errors.length} Hard Compatibility Error
                    {compatibility.errors.length === 1 ? '' : 's'}
                  </p>
                  <ul className="list-inside list-disc space-y-1">
                    {compatibility.errors.map((err, i) => (
                      <li key={i}>{err.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              {compatibility.warnings.length > 0 && (
                <div className="space-y-1 rounded-xl border border-[color-mix(in_srgb,var(--status-warn)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-warn)_10%,transparent)] p-3 text-xs text-[var(--status-warn)]">
                  <p className="font-semibold">
                    {compatibility.warnings.length} Advisory Warning
                    {compatibility.warnings.length === 1 ? '' : 's'}
                  </p>
                  <ul className="list-inside list-disc space-y-0.5">
                    {compatibility.warnings.map((w, i) => (
                      <li key={i}>{w.message}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}
