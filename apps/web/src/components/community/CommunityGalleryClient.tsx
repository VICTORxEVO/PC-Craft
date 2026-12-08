'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Flame,
  MonitorPlay,
  Search,
  ThumbsUp,
  User,
  Wrench,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AppProviders';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatDate, formatPrice, formatWattage } from '@/lib/format';
import type { CommunityBuildListResponse, CustomBuildDto } from '@/lib/types';

type SortOption = 'popular' | 'newest' | 'price_asc' | 'price_desc';

const BUDGET_PRESETS: Array<{ label: string; maxPrice?: number }> = [
  { label: 'All Budgets' },
  { label: 'Under $1,200', maxPrice: 1200 },
  { label: 'Under $2,000', maxPrice: 2000 },
  { label: 'Under $3,000', maxPrice: 3000 },
];

function resolveBuildCoverImage(build: CustomBuildDto): {
  url: string;
  isUserPhoto: boolean;
} {
  if (build.showcaseImages.length > 0 && build.showcaseImages[0]?.url) {
    return { url: build.showcaseImages[0].url, isUserPhoto: true };
  }
  const casePart = build.items.find((i) => i.slotCategory === 'CASE');
  const gpuPart = build.items.find((i) => i.slotCategory === 'GPU');
  const cpuPart = build.items.find((i) => i.slotCategory === 'CPU');
  const fallbackUrl =
    casePart?.product.primaryImageUrl ??
    gpuPart?.product.primaryImageUrl ??
    cpuPart?.product.primaryImageUrl ??
    build.items[0]?.product.primaryImageUrl ??
    'https://placehold.co/800x600/28211d/f5efe6?text=Community+Rig';

  return { url: fallbackUrl, isUserPhoto: false };
}

export function CommunityGalleryClient() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [sort, setSort] = useState<SortOption>('popular');
  const [page, setPage] = useState(1);

  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', '9');
  params.set('sort', sort);
  if (search.trim()) params.set('q', search.trim());
  if (maxPrice !== undefined) params.set('maxPrice', String(maxPrice));

  const queryKey = ['community-builds', search.trim(), maxPrice ?? 'all', sort, page];

  const { data, isLoading } = useQuery<CommunityBuildListResponse>({
    queryKey,
    queryFn: () =>
      apiFetch<CommunityBuildListResponse>(
        `/builds/community?${params.toString()}`
      ),
  });

  const likeMutation = useMutation({
    mutationFn: (buildId: string) =>
      apiFetch<{ buildId: string; liked: boolean; likesCount: number }>(
        `/builds/${encodeURIComponent(buildId)}/like`,
        { method: 'POST' }
      ),
    onSuccess: (res) => {
      queryClient.setQueryData<CommunityBuildListResponse>(queryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          items: old.items.map((b) =>
            b.id === res.buildId
              ? {
                  ...b,
                  likesCount: res.likesCount,
                  viewerHasLiked: res.liked,
                }
              : b
          ),
        };
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not update upvote'
      );
    },
  });

  const handleUpvote = (buildId: string) => {
    if (!user) {
      toast.info('Sign in to upvote community PC builds');
      return;
    }
    likeMutation.mutate(buildId);
  };

  const builds = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Hero Header */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--accent-secondary)]">
            <Flame className="h-4 w-4 text-[var(--accent-primary)]" />
            Builder Showcase
          </div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            Community PC Builds
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Explore real custom rigs engineered by the I Build It community.
            Inspect thermals and wattage, upvote your favorites, or clone any
            rig straight into the 8-slot PC Builder.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/builder">
            <Button>
              <Wrench className="h-4 w-4" />
              Engineer Your Own Rig
            </Button>
          </Link>
          {user && (
            <Link href="/account/builds">
              <Button variant="secondary">Publish My Saved Build</Button>
            </Link>
          )}
        </div>
      </div>

      {/* Filters & Sort Bar */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-7">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by CPU, GPU, chassis, or rig name (e.g., 7800X3D, RTX 4070, Fractal)..."
              className="pl-10"
            />
          </div>

          <div className="md:col-span-5">
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as SortOption);
                setPage(1);
              }}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value="popular">Sort: Most Upvoted</option>
              <option value="newest">Sort: Newest Published</option>
              <option value="price_asc">Sort: Price (Low to High)</option>
              <option value="price_desc">Sort: Price (High to Low)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-[var(--text-secondary)]">
              Budget:
            </span>
            {BUDGET_PRESETS.map((preset) => {
              const active = maxPrice === preset.maxPrice;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setMaxPrice(preset.maxPrice);
                    setPage(1);
                  }}
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {pagination && (
            <span className="text-xs text-[var(--text-secondary)]">
              {pagination.total} community rig
              {pagination.total === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </Card>

      {/* Gallery Grid */}
      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-[420px] rounded-2xl" />
          <Skeleton className="h-[420px] rounded-2xl" />
          <Skeleton className="h-[420px] rounded-2xl" />
        </div>
      ) : builds.length === 0 ? (
        <EmptyState
          icon={<Wrench className="h-6 w-6" />}
          title="No community builds matched those filters"
          description="Try clearing your search or budget ceiling, or publish your own custom build from My Saved Builds."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setMaxPrice(undefined);
                setSort('popular');
                setPage(1);
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {builds.map((build) => {
            const cover = resolveBuildCoverImage(build);
            const cpu = build.items.find((i) => i.slotCategory === 'CPU');
            const gpu = build.items.find((i) => i.slotCategory === 'GPU');

            return (
              <Card
                key={build.id}
                className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent-primary)_45%,var(--border-subtle))] hover:shadow-lg"
              >
                {/* Cover Image */}
                <div className="relative aspect-[16/10] overflow-hidden bg-[var(--bg-elevated)]">
                  <Link
                    href={`/community/${build.slug}`}
                    className="block h-full w-full"
                  >
                    <img
                      src={cover.url}
                      alt={build.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-103"
                    />
                  </Link>

                  <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
                    {cover.isUserPhoto && (
                      <Badge
                        tone="amber"
                        className="bg-[var(--bg-primary)]/90 backdrop-blur-xs"
                      >
                        <Camera className="h-3 w-3" />
                        Builder Photo
                      </Badge>
                    )}
                    {build.isCompatible && (
                      <Badge
                        tone="ok"
                        className="bg-[var(--bg-primary)]/90 backdrop-blur-xs"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </Badge>
                    )}
                  </div>

                  {/* Upvote Pill */}
                  <button
                    type="button"
                    onClick={() => handleUpvote(build.id)}
                    className={`font-mono-spec absolute right-3 top-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold backdrop-blur-xs transition-colors ${
                      build.viewerHasLiked
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/90 text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]'
                    }`}
                    aria-label="Upvote community build"
                  >
                    <ThumbsUp
                      className={`h-3.5 w-3.5 ${build.viewerHasLiked ? 'fill-current' : ''}`}
                    />
                    {build.likesCount}
                  </button>
                </div>

                {/* Body */}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <User className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      {build.user?.name ?? 'Community Builder'}
                    </span>
                    <span>{formatDate(build.createdAt)}</span>
                  </div>

                  <Link
                    href={`/community/${build.slug}`}
                    className="font-display mt-1.5 line-clamp-1 text-lg font-bold hover:text-[var(--accent-primary)]"
                  >
                    {build.name}
                  </Link>

                  {build.description && (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {build.description}
                    </p>
                  )}

                  {/* Highlight CPU & GPU specs */}
                  <div className="mt-3 space-y-1.5">
                    {cpu && (
                      <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs">
                        <Cpu className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                        <span className="truncate font-medium">
                          {cpu.product.name}
                        </span>
                      </div>
                    )}
                    {gpu && (
                      <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs">
                        <MonitorPlay className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
                        <span className="truncate font-medium">
                          {gpu.product.name}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-auto pt-4">
                    <div className="flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-3">
                      <div>
                        <span className="font-mono-spec text-lg font-bold text-[var(--text-primary)]">
                          {formatPrice(build.liveTotalPrice)}
                        </span>
                        <span className="font-mono-spec ml-2 inline-flex items-center gap-0.5 text-xs text-[var(--accent-secondary)]">
                          <Zap className="h-3 w-3" />
                          {formatWattage(build.estimatedWattage)}
                        </span>
                      </div>
                      <span className="text-xs text-[var(--text-secondary)]">
                        {build.items.length} parts
                      </span>
                    </div>

                    <Link
                      href={`/community/${build.slug}`}
                      className="mt-3 block"
                    >
                      <Button variant="secondary" size="sm" className="w-full">
                        Inspect & Clone Rig →
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <span className="font-mono-spec text-xs text-[var(--text-secondary)]">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= pagination.totalPages}
            onClick={() =>
              setPage((p) => Math.min(pagination.totalPages, p + 1))
            }
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
