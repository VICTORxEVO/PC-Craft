'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  BUILDER_SLOTS,
  type HardwareCategory,
  HardwareCategorySchema,
} from '@ibuildit/shared';
import {
  PartPickerDrawer,
  type PartPickerTarget,
} from '@/components/builder/PartPickerDrawer';
import { BuildMerchantOptimizer } from '@/components/builder/BuildMerchantOptimizer';
import { WattageMeter } from '@/components/builder/WattageMeter';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatPrice, isProductAvailable } from '@/lib/format';
import type { CustomBuildDto, ProductDto } from '@/lib/types';
import {
  getBuilderSummary,
  toBuildItemsPayload,
  useBuilderStore,
} from '@/stores/useBuilderStore';

export function PcBuilderClient() {
  const searchParams = useSearchParams();
  const state = useBuilderStore();

  const [hydrated, setHydrated] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<PartPickerTarget | null>(
    null
  );
  const [savingBuild, setSavingBuild] = useState(false);
  const [savedShareSlug, setSavedShareSlug] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    const openSlot = searchParams.get('openSlot');
    if (openSlot) {
      const parsed = HardwareCategorySchema.safeParse(openSlot);
      if (parsed.success) {
        setPickerTarget({ category: parsed.data });
      }
    }
  }, [searchParams]);

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="mb-6 h-14 w-80" />
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const { selectedParts, totalPrice, compatibility } = getBuilderSummary(state);
  const selectedPsuWattage = state.psu
    ? Number(state.psu.specs.wattage ?? 0)
    : null;

  const outOfStockParts = selectedParts.filter((p) => !isProductAvailable(p));

  const handleSaveAndShare = async () => {
    const itemsPayload = toBuildItemsPayload(state);
    if (itemsPayload.length === 0) {
      toast.error('Select at least one component before saving');
      return;
    }

    setSavingBuild(true);
    try {
      const res = await apiFetch<{ build: CustomBuildDto }>('/builds', {
        method: 'POST',
        body: {
          name: state.buildName.trim() || 'My Custom Rig',
          items: itemsPayload,
          isPublic: false,
        },
      });
      setSavedShareSlug(res.build.slug);
      const url = `${window.location.origin}/builder/${res.build.slug}`;
      await navigator.clipboard?.writeText(url).catch(() => undefined);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
      toast.success('Build saved! Shareable link copied to clipboard.');
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not save build'
      );
    } finally {
      setSavingBuild(false);
    }
  };

  const getSingleSlotPart = (
    cat: Exclude<HardwareCategory, 'RAM' | 'STORAGE'>
  ): ProductDto | null => {
    switch (cat) {
      case 'CPU':
        return state.cpu;
      case 'CPU_COOLER':
        return state.cpuCooler;
      case 'MOTHERBOARD':
        return state.motherboard;
      case 'GPU':
        return state.gpu;
      case 'CASE':
        return state.case;
      case 'PSU':
        return state.psu;
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex-1">
          <Badge tone="amber" className="mb-2">
            Interactive 8-Slot Configurator
          </Badge>
          <div className="flex max-w-md items-center gap-2">
            <Input
              value={state.buildName}
              onChange={(e) => state.setBuildName(e.target.value)}
              placeholder="Name your custom PC build..."
              className="font-display text-base font-bold"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            disabled={selectedParts.length === 0 || savingBuild}
            onClick={handleSaveAndShare}
          >
            <Share2 className="h-4 w-4 text-[var(--accent-primary)]" />
            {savingBuild ? 'Saving...' : 'Save & Copy Share Link'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={selectedParts.length === 0}
            onClick={() => {
              state.clearBuild();
              setSavedShareSlug(null);
              toast.info('Cleared PC Builder slots');
            }}
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>
        </div>
      </div>

      {/* Share Link Banner */}
      {savedShareSlug && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--status-ok)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-ok)_12%,transparent)] px-4 py-3 text-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[var(--status-ok)]" />
            <span>Shareable build snapshot ready:</span>
            <Link
              href={`/builder/${savedShareSlug}`}
              className="font-mono-spec font-semibold underline"
            >
              /builder/{savedShareSlug}
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const url = `${window.location.origin}/builder/${savedShareSlug}`;
                await navigator.clipboard?.writeText(url);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
              }}
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy URL
                </>
              )}
            </Button>
            <Link href={`/builder/${savedShareSlug}`}>
              <Button size="sm" variant="outline">
                Open Snapshot <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Main Split: 8-Slot Table + Sticky Compatibility & Power Panel */}
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_390px]">
        {/* Left: 8 Hardware Slots */}
        <div className="space-y-3.5">
          {BUILDER_SLOTS.map((slot) => {
            if (slot.allowMultiple) {
              const multiCategory = slot.category as 'RAM' | 'STORAGE';
              const items =
                multiCategory === 'RAM' ? state.ram : state.storage;
              const canAddMore = items.length < slot.maxItems;

              return (
                <Card key={slot.category} className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-primary)]">
                        <CategoryIcon category={slot.category} />
                      </span>
                      <div>
                        <h2 className="text-sm font-bold">{slot.label}</h2>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Up to {slot.maxItems}{' '}
                          {multiCategory === 'RAM' ? 'kits' : 'drives'} (
                          {items.length}/{slot.maxItems} installed)
                        </p>
                      </div>
                    </div>

                    {canAddMore && (
                      <Button
                        size="sm"
                        variant={items.length === 0 ? 'primary' : 'secondary'}
                        onClick={() =>
                          setPickerTarget({ category: multiCategory })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {items.length === 0
                          ? `Choose ${slot.shortLabel}`
                          : `Add ${slot.shortLabel}`}
                      </Button>
                    )}
                  </div>

                  {items.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                      {items.map((prod, idx) => (
                        <div
                          key={`${prod.id}-${idx}`}
                          className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5"
                        >
                          <img
                            src={
                              prod.primaryImageUrl ??
                              'https://placehold.co/80x80/28211d/f5efe6?text=Part'
                            }
                            alt={prod.name}
                            className="h-12 w-12 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/products/${prod.slug}`}
                              className="block truncate text-sm font-semibold hover:text-[var(--accent-primary)]"
                            >
                              {prod.name}
                            </Link>
                            <p className="text-xs text-[var(--text-secondary)]">
                              {prod.brand}
                              {!isProductAvailable(prod) && (
                                <span className="ml-2 text-[var(--status-error)]">
                                  · Out of Stock
                                </span>
                              )}
                            </p>
                          </div>
                          <span className="font-mono-spec text-sm font-bold">
                            {formatPrice(prod.effectivePrice)}
                          </span>
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setPickerTarget({
                                  category: multiCategory,
                                  replaceMultiIndex: idx,
                                })
                              }
                              title="Swap component"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                state.removeMultiItem(multiCategory, idx)
                              }
                              title="Remove component"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[var(--status-error)]" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            }

            const singleCat = slot.category as Exclude<
              HardwareCategory,
              'RAM' | 'STORAGE'
            >;
            const selected = getSingleSlotPart(singleCat);

            const optionalHint =
              singleCat === 'CPU_COOLER' &&
              state.cpu?.specs.includesCooler === true
                ? 'Optional — CPU includes stock cooler'
                : singleCat === 'GPU' &&
                    state.cpu?.specs.integratedGraphics === true
                  ? 'Optional — CPU has integrated graphics'
                  : slot.requiredForBoot
                    ? 'Required component'
                    : 'Recommended component';

            return (
              <Card key={slot.category} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-primary)]">
                      <CategoryIcon category={slot.category} />
                    </span>
                    <div>
                      <h2 className="text-sm font-bold">{slot.label}</h2>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {optionalHint}
                      </p>
                    </div>
                  </div>

                  {!selected && (
                    <Button
                      size="sm"
                      onClick={() =>
                        setPickerTarget({ category: slot.category })
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Choose {slot.shortLabel}
                    </Button>
                  )}
                </div>

                {selected && (
                  <div className="mt-3 flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                    <img
                      src={
                        selected.primaryImageUrl ??
                        'https://placehold.co/80x80/28211d/f5efe6?text=Part'
                      }
                      alt={selected.name}
                      className="h-12 w-12 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/products/${selected.slug}`}
                        className="block truncate text-sm font-semibold hover:text-[var(--accent-primary)]"
                      >
                        {selected.name}
                      </Link>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {selected.brand}
                        {!isProductAvailable(selected) && (
                          <span className="ml-2 font-medium text-[var(--status-error)]">
                            · Out of Stock
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="font-mono-spec text-sm font-bold">
                      {formatPrice(selected.effectivePrice)}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setPickerTarget({ category: slot.category })
                        }
                        title="Swap component"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => state.removeSingleSlot(singleCat)}
                        title="Remove component"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--status-error)]" />
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        {/* Right: Sticky Power, Compatibility & Checkout Summary */}
        <div className="space-y-4 lg:sticky lg:top-20">
          <WattageMeter
            breakdown={compatibility.wattageBreakdown}
            selectedPsuWattage={selectedPsuWattage}
          />

          {/* Compatibility Report Card */}
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Compatibility Check</h3>
              {selectedParts.length === 0 ? (
                <Badge tone="default">No parts yet</Badge>
              ) : compatibility.isCompatible ? (
                <Badge tone="ok">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Compatible
                </Badge>
              ) : (
                <Badge tone="error">
                  <ShieldAlert className="h-3.5 w-3.5" />{' '}
                  {compatibility.errors.length} Issue
                  {compatibility.errors.length === 1 ? '' : 's'}
                </Badge>
              )}
            </div>

            {selectedParts.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Pick a CPU, Motherboard, or Case to begin live socket, DDR, and
                clearance checks.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {compatibility.errors.length === 0 &&
                  compatibility.warnings.length === 0 && (
                    <p className="rounded-xl bg-[color-mix(in_srgb,var(--status-ok)_12%,transparent)] px-3 py-2 text-xs text-[var(--status-ok)]">
                      Zero conflicts or thermal/clearance warnings across all
                      selected components.
                    </p>
                  )}

                {compatibility.errors.map((err) => (
                  <div
                    key={err.code}
                    className="rounded-xl border border-[color-mix(in_srgb,var(--status-error)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] p-3 text-xs text-[var(--status-error)]"
                  >
                    <p className="flex items-start gap-1.5 font-medium">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{err.message}</span>
                    </p>
                  </div>
                ))}

                {compatibility.warnings.map((warn) => (
                  <div
                    key={warn.code}
                    className="rounded-xl border border-[color-mix(in_srgb,var(--status-warn)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-warn)_12%,transparent)] p-3 text-xs text-[var(--status-warn)]"
                  >
                    <p className="flex items-start gap-1.5 font-medium">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{warn.message}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Moroccan Build Cost Optimizer & Direct Store Links */}
          <BuildMerchantOptimizer
            parts={selectedParts.map((product) => ({ product, quantity: 1 }))}
          />
        </div>
      </div>

      {/* Slide-Over Smart Part Picker */}
      <PartPickerDrawer
        target={pickerTarget}
        builderState={state}
        onSelect={(product, replaceMultiIndex) => {
          if (
            replaceMultiIndex !== undefined &&
            (product.category === 'RAM' || product.category === 'STORAGE')
          ) {
            state.replaceMultiItem(product.category, replaceMultiIndex, product);
          } else {
            state.setPart(product);
          }
          toast.success(`Selected ${product.name}`);
        }}
        onClose={() => setPickerTarget(null)}
      />
    </div>
  );
}
