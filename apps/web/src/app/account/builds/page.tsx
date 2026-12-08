'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  ThumbsUp,
  Trash2,
  Upload,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  EmptyState,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatDate, formatPrice, formatWattage } from '@/lib/format';
import type { BuildShowcaseImageDto, CustomBuildDto } from '@/lib/types';
import { useBuilderStore } from '@/stores/useBuilderStore';

export default function AccountBuildsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const loadFromSavedBuild = useBuilderStore((s) => s.loadFromSavedBuild);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [uploadingBuildId, setUploadingBuildId] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{ items: CustomBuildDto[] }>({
    queryKey: ['builds', 'mine'],
    queryFn: () => apiFetch<{ items: CustomBuildDto[] }>('/builds/mine'),
  });

  const updateBuildMutation = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: {
        isPublic?: boolean;
        showcaseImages?: BuildShowcaseImageDto[];
      };
    }) =>
      apiFetch<{ build: CustomBuildDto }>(
        `/builds/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          body,
        }
      ),
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['builds', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['community-builds'] });
      if (vars.body.isPublic !== undefined) {
        toast.success(
          res.build.isPublic
            ? `"${res.build.name}" published to Community Showcase!`
            : `"${res.build.name}" switched to private unlisted link`
        );
      } else {
        toast.success('Showcase photos updated');
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to update build'
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ id: string; deleted: boolean }>(
        `/builds/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['builds', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['community-builds'] });
      toast.success('Saved build deleted');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to delete build'
      );
    },
  });

  const handleUploadPhoto = async (buildId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file) return;

    setUploadingBuildId(buildId);
    try {
      const formData = new FormData();
      formData.append('file', file);

      await apiFetch<{ build: CustomBuildDto }>(
        `/builds/${encodeURIComponent(buildId)}/images`,
        {
          method: 'POST',
          body: formData,
        }
      );

      await queryClient.invalidateQueries({ queryKey: ['builds', 'mine'] });
      await queryClient.invalidateQueries({ queryKey: ['community-builds'] });
      toast.success('Rig showcase photo uploaded!');
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to upload build photo'
      );
    } finally {
      setUploadingBuildId(null);
    }
  };

  const handleRemovePhoto = (build: CustomBuildDto, index: number) => {
    const remaining = build.showcaseImages.filter((_, idx) => idx !== index);
    updateBuildMutation.mutate({
      id: build.id,
      body: { showcaseImages: remaining },
    });
  };

  const handleCopyShareLink = async (build: CustomBuildDto) => {
    const path = build.isPublic
      ? `/community/${build.slug}`
      : `/builder/${build.slug}`;
    const shareUrl = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedSlug(build.slug);
      toast.success('Build link copied!');
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      toast.error('Unable to copy link');
    }
  };

  const handleLoadIntoWorkbench = (build: CustomBuildDto) => {
    loadFromSavedBuild(build, { skipUnavailable: true });
    if (build.hasUnavailableParts) {
      toast.warning(
        `Loaded "${build.name}" into Builder (skipped ${build.unavailableParts.length} unavailable part${build.unavailableParts.length === 1 ? '' : 's'})`
      );
    } else {
      toast.success(`Loaded "${build.name}" into PC Builder!`);
    }
    router.push('/builder');
  };

  const builds = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">My Saved PC Builds</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Reload saved rigs into the 8-slot workbench, upload up to 3 rig
            photos, and publish your favorites to the Community Showcase.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/community">
            <Button size="sm" variant="secondary">
              <Globe className="h-4 w-4" />
              Community Gallery
            </Button>
          </Link>
          <Link href="/builder">
            <Button size="sm">
              <Wrench className="h-4 w-4" />
              New Custom Build
            </Button>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : builds.length === 0 ? (
        <EmptyState
          icon={<Wrench className="h-6 w-6" />}
          title="No saved custom builds yet"
          description="Configure parts in the interactive PC Builder and click Save & Share to store your builds in your account."
          action={
            <Link href="/builder">
              <Button>Open 8-Slot PC Builder</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {builds.map((build) => {
            const isUploadingThis = uploadingBuildId === build.id;
            const photoCount = build.showcaseImages.length;

            return (
              <Card key={build.id} className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={
                          build.isPublic
                            ? `/community/${build.slug}`
                            : `/builder/${build.slug}`
                        }
                        className="font-display text-lg font-bold hover:text-[var(--accent-primary)]"
                      >
                        {build.name}
                      </Link>

                      {build.isCompatible ? (
                        <Badge tone="ok">
                          <CheckCircle2 className="h-3 w-3" />
                          Compatible
                        </Badge>
                      ) : (
                        <Badge tone="error">
                          <AlertTriangle className="h-3 w-3" />
                          Compatibility Issue
                        </Badge>
                      )}

                      {build.isPublic ? (
                        <Badge tone="accent">
                          <Globe className="h-3 w-3" />
                          Public in Community
                        </Badge>
                      ) : (
                        <Badge>
                          <Lock className="h-3 w-3" />
                          Unlisted Link
                        </Badge>
                      )}

                      {build.likesCount > 0 && (
                        <Badge tone="amber" className="font-mono-spec">
                          <ThumbsUp className="h-3 w-3" />
                          {build.likesCount}
                        </Badge>
                      )}

                      {build.hasUnavailableParts && (
                        <Badge tone="warn">
                          <AlertTriangle className="h-3 w-3" />
                          {build.unavailableParts.length} Part
                          {build.unavailableParts.length === 1 ? '' : 's'} Out of
                          Stock
                        </Badge>
                      )}
                    </div>

                    {build.description && (
                      <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
                        {build.description}
                      </p>
                    )}

                    <p className="text-xs text-[var(--text-secondary)]">
                      Saved {formatDate(build.createdAt)} · {build.items.length}{' '}
                      component slots
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-1 sm:items-end">
                    <span className="font-mono-spec text-xl font-bold text-[var(--accent-primary)]">
                      {formatPrice(build.liveTotalPrice)}
                    </span>
                    <span className="font-mono-spec inline-flex items-center gap-1 text-xs text-[var(--accent-secondary)]">
                      <Zap className="h-3.5 w-3.5" />
                      Est. {formatWattage(build.estimatedWattage)}
                    </span>
                  </div>
                </div>

                {/* Component chips */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {build.items.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs"
                    >
                      <CategoryIcon
                        category={item.slotCategory}
                        className="h-3.5 w-3.5 text-[var(--accent-primary)]"
                      />
                      <span className="max-w-44 truncate font-medium">
                        {item.product.name}
                      </span>
                      {item.quantity > 1 && (
                        <span className="font-mono-spec text-[var(--text-secondary)]">
                          ×{item.quantity}
                        </span>
                      )}
                    </span>
                  ))}
                </div>

                {/* Showcase Photos Strip (Max 3) */}
                <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Camera className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                      Showcase Rig Photos ({photoCount}/3)
                    </div>

                    {photoCount < 3 && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)]">
                        <Upload className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        {isUploadingThis ? 'Uploading...' : '+ Upload Rig Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          disabled={isUploadingThis}
                          onChange={(e) => {
                            void handleUploadPhoto(build.id, e.target.files);
                            e.currentTarget.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  {photoCount > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {build.showcaseImages.map((img, idx) => (
                        <div
                          key={`${img.url}-${idx}`}
                          className="group relative h-20 w-28 overflow-hidden rounded-xl border border-[var(--border-subtle)]"
                        >
                          <img
                            src={img.url}
                            alt={img.altText ?? `${build.name} photo ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(build, idx)}
                            disabled={updateBuildMutation.isPending}
                            className="absolute right-1 top-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-[var(--status-error)]"
                            title="Remove photo"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                      Add up to 3 completed desk/chassis photos to feature your
                      rig in the public Community Showcase.
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleLoadIntoWorkbench(build)}
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      Load in Builder
                    </Button>

                    <Button
                      size="sm"
                      variant={build.isPublic ? 'outline' : 'secondary'}
                      disabled={updateBuildMutation.isPending}
                      onClick={() =>
                        updateBuildMutation.mutate({
                          id: build.id,
                          body: { isPublic: !build.isPublic },
                        })
                      }
                    >
                      {build.isPublic ? (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          Unpublish from Community
                        </>
                      ) : (
                        <>
                          <Globe className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                          Publish to Community
                        </>
                      )}
                    </Button>

                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleCopyShareLink(build)}
                    >
                      {copiedSlug === build.slug ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Share Link
                        </>
                      )}
                    </Button>

                    <Link
                      href={
                        build.isPublic
                          ? `/community/${build.slug}`
                          : `/builder/${build.slug}`
                      }
                    >
                      <Button size="sm" variant="ghost">
                        {build.isPublic ? 'View Showcase' : 'Open Permalink'}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>

                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(build.id)}
                    className="text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] hover:text-[var(--status-error)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
