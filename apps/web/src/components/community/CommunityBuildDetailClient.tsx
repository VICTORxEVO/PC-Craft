'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ShoppingBag,
  ThumbsUp,
  User,
  Wrench,
} from 'lucide-react';
import { CATEGORY_METADATA } from '@ibuildit/shared';
import { BuildMerchantOptimizer } from '@/components/builder/BuildMerchantOptimizer';
import { WattageMeter } from '@/components/builder/WattageMeter';
import { useAuth } from '@/components/providers/AppProviders';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  EmptyState,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatDate, formatPrice } from '@/lib/format';
import type { CustomBuildDto } from '@/lib/types';
import { useBuilderStore } from '@/stores/useBuilderStore';

export function CommunityBuildDetailClient({ slug }: { slug: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const loadFromSavedBuild = useBuilderStore((s) => s.loadFromSavedBuild);

  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const { data, isLoading, error } = useQuery<{ build: CustomBuildDto }>({
    queryKey: ['community-build', slug],
    queryFn: () =>
      apiFetch<{ build: CustomBuildDto }>(
        `/builds/${encodeURIComponent(slug)}`
      ),
  });

  const likeMutation = useMutation({
    mutationFn: (buildId: string) =>
      apiFetch<{ buildId: string; liked: boolean; likesCount: number }>(
        `/builds/${encodeURIComponent(buildId)}/like`,
        { method: 'POST' }
      ),
    onSuccess: (res) => {
      queryClient.setQueryData<{ build: CustomBuildDto }>(
        ['community-build', slug],
        (old) =>
          old
            ? {
                build: {
                  ...old.build,
                  likesCount: res.likesCount,
                  viewerHasLiked: res.liked,
                },
              }
            : old
      );
      queryClient.invalidateQueries({ queryKey: ['community-builds'] });
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Unable to toggle upvote'
      );
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-8 lg:grid-cols-12">
          <Skeleton className="h-[440px] lg:col-span-7" />
          <Skeleton className="h-[440px] lg:col-span-5" />
        </div>
      </div>
    );
  }

  const build = data?.build;
  if (error || !build) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Community build not found"
          description="This build link may have been deleted or unpublished."
          action={
            <Link href="/community">
              <Button>Back to Community Gallery</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const galleryImages =
    build.showcaseImages.length > 0
      ? build.showcaseImages.map((img, i) => ({
          key: `showcase-${i}`,
          url: img.url,
          label: img.altText ?? `${build.name} photo ${i + 1}`,
          isBuilderPhoto: true,
        }))
      : build.items
          .filter((i) => Boolean(i.product.primaryImageUrl))
          .map((i) => ({
            key: i.id,
            url: i.product.primaryImageUrl!,
            label: i.product.name,
            isBuilderPhoto: false,
          }));

  const activePhoto = galleryImages[selectedPhotoIdx] ??
    galleryImages[0] ?? {
      key: 'fallback',
      url: 'https://placehold.co/900x600/28211d/f5efe6?text=Community+Rig',
      label: build.name,
      isBuilderPhoto: false,
    };

  const psuPart = build.items.find((i) => i.slotCategory === 'PSU');
  const psuWattage =
    typeof psuPart?.product.specs.wattage === 'number'
      ? psuPart.product.specs.wattage
      : null;

  const availableCartParts = build.items
    .filter((i) => i.product.isActive && i.product.stock >= i.quantity)
    .map((i) => ({ product: i.product, quantity: i.quantity }));

  const handleCloneToBuilder = () => {
    loadFromSavedBuild(build, { skipUnavailable: true });
    toast.success(`Cloned "${build.name}" into your 8-slot PC Builder!`);
    router.push('/builder');
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast.success('Community build link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy link');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Breadcrumb */}
      <div>
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Community Showcase
        </Link>
      </div>

      {/* Hero Grid: Photo Showcase + Build Summary */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Photos */}
        <div className="space-y-3 lg:col-span-7">
          <div className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
            <img
              src={activePhoto.url}
              alt={activePhoto.label}
              className="aspect-[16/10] w-full object-cover"
            />
            {activePhoto.isBuilderPhoto && (
              <div className="absolute left-4 top-4">
                <Badge
                  tone="amber"
                  className="bg-[var(--bg-primary)]/90 backdrop-blur-xs"
                >
                  <Camera className="h-3 w-3" />
                  Uploaded Builder Rig Photo
                </Badge>
              </div>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {galleryImages.map((img, idx) => (
                <button
                  key={img.key}
                  type="button"
                  onClick={() => setSelectedPhotoIdx(idx)}
                  className={`h-16 w-24 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-opacity ${
                    idx === selectedPhotoIdx
                      ? 'border-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.label}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Builder Attribution, Upvote, Wattage & Clone Actions */}
        <div className="space-y-5 lg:col-span-5">
          <Card className="space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--accent-primary)]">
                  <User className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {build.user?.name ?? 'Community Builder'}
                  </p>
                  <p className="text-[11px]">
                    Published {formatDate(build.createdAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={build.viewerHasLiked ? 'primary' : 'secondary'}
                  disabled={likeMutation.isPending}
                  onClick={() => {
                    if (!user) {
                      toast.info('Sign in to upvote community rigs');
                      return;
                    }
                    likeMutation.mutate(build.id);
                  }}
                >
                  <ThumbsUp
                    className={`h-3.5 w-3.5 ${build.viewerHasLiked ? 'fill-current' : ''}`}
                  />
                  <span className="font-mono-spec">{build.likesCount}</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopyShareLink}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                {build.isCompatible ? (
                  <Badge tone="ok">
                    <CheckCircle2 className="h-3 w-3" />
                    100% Compatible
                  </Badge>
                ) : (
                  <Badge tone="error">
                    <AlertTriangle className="h-3 w-3" />
                    Compatibility Notes
                  </Badge>
                )}
                {build.hasUnavailableParts && (
                  <Badge tone="warn">
                    {build.unavailableParts.length} part
                    {build.unavailableParts.length === 1 ? '' : 's'} out of
                    stock
                  </Badge>
                )}
              </div>

              <h1 className="font-display mt-2.5 text-2xl font-bold sm:text-3xl">
                {build.name}
              </h1>
              {build.description && (
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {build.description}
                </p>
              )}
            </div>

            <WattageMeter
              breakdown={build.compatibility.wattageBreakdown}
              selectedPsuWattage={psuWattage}
            />

            <div className="flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-4">
              <span className="text-sm text-[var(--text-secondary)]">
                Best Moroccan Stores Total
              </span>
              <span className="font-mono-spec text-2xl font-bold text-[var(--accent-primary)]">
                {formatPrice(build.liveTotalPrice)}
              </span>
            </div>

            <Button size="lg" className="w-full" onClick={handleCloneToBuilder}>
              <Wrench className="h-4 w-4" />
              Clone to My PC Builder
            </Button>
          </Card>

          <BuildMerchantOptimizer
            parts={build.items.map((i) => ({
              product: i.product,
              quantity: i.quantity,
            }))}
          />
        </div>
      </div>

      {/* Complete 8-Slot Hardware Spec Breakdown */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold">
          Hardware Component Breakdown ({build.items.length} slots)
        </h2>

        <div className="grid gap-3 md:grid-cols-2">
          {build.items.map((item) => {
            const meta = CATEGORY_METADATA[item.slotCategory];
            const inStock =
              item.product.isActive && item.product.stock >= item.quantity;

            return (
              <Card key={item.id} className="flex items-center gap-4 p-4">
                <img
                  src={
                    item.product.primaryImageUrl ??
                    'https://placehold.co/96x96/28211d/f5efe6?text=Part'
                  }
                  alt={item.product.name}
                  className="h-16 w-16 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge className="text-[10px]">
                      <CategoryIcon
                        category={item.slotCategory}
                        className="h-3 w-3"
                      />
                      {meta.shortLabel}
                    </Badge>
                    {item.quantity > 1 && (
                      <Badge tone="accent" className="font-mono-spec text-[10px]">
                        ×{item.quantity}
                      </Badge>
                    )}
                    {!inStock && (
                      <Badge tone="warn" className="text-[10px]">
                        Out of Stock
                      </Badge>
                    )}
                  </div>

                  <Link
                    href={`/products/${item.product.slug}`}
                    className="mt-1 block truncate text-sm font-semibold hover:text-[var(--accent-primary)]"
                  >
                    {item.product.name}
                  </Link>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {item.product.brand}
                  </p>
                </div>

                <span className="font-mono-spec shrink-0 text-sm font-bold">
                  {formatPrice(item.product.effectivePrice * item.quantity)}
                </span>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
