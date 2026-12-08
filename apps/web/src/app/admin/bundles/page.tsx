'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Edit3,
  Layers,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatPrice, formatWattage } from '@/lib/format';
import type { BundleDto } from '@/lib/types';

export default function AdminBundlesPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{ items: BundleDto[] }>({
    queryKey: ['admin', 'bundles'],
    queryFn: () =>
      apiFetch<{ items: BundleDto[] }>('/bundles?includeInactive=true'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ id: string; deleted: boolean }>(
        `/bundles/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'bundles'] });
      toast.success('Bundle deleted');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to delete bundle'
      );
    },
  });

  const bundles = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-secondary)]">
            Curated Pre-Built Rigs
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">
            Bundles Composer
          </h1>
        </div>
        <Link href="/admin/bundles/new">
          <Button>
            <Plus className="h-4 w-4" />
            Compose New Bundle
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      ) : bundles.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="No pre-built bundles yet"
          description="Combine compatible PC parts into a discounted curated rig using the visual composer."
          action={
            <Link href="/admin/bundles/new">
              <Button>Compose First Bundle</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {bundles.map((bundle) => (
            <Card key={bundle.id} className="overflow-hidden">
              <div className="flex flex-col gap-4 p-5 sm:flex-row">
                <img
                  src={bundle.coverImageUrl}
                  alt={bundle.name}
                  className="h-28 w-full shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover sm:w-28"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="amber">{bundle.targetTier}</Badge>
                    <Badge tone={bundle.isActive ? 'ok' : 'default'}>
                      {bundle.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                    {bundle.isCompatible && (
                      <Badge tone="ok">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </Badge>
                    )}
                  </div>

                  <h2 className="font-display truncate text-lg font-bold">
                    {bundle.name}
                  </h2>
                  <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">
                    {bundle.tagline}
                  </p>

                  <div className="flex flex-wrap items-baseline gap-3 pt-1">
                    <span className="font-mono-spec text-lg font-bold text-[var(--accent-primary)]">
                      {formatPrice(bundle.bundlePrice)}
                    </span>
                    <span className="font-mono-spec text-xs text-[var(--text-secondary)] line-through">
                      {formatPrice(bundle.partsTotal)}
                    </span>
                    <Badge tone="ok" className="font-mono-spec text-[10px]">
                      Save {formatPrice(bundle.savingsAmount)} (
                      {bundle.savingsPercent}%)
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-[var(--text-secondary)]">
                    <span className="font-mono-spec inline-flex items-center gap-1">
                      <Zap className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                      {formatWattage(bundle.estimatedWattage)} ·{' '}
                      {bundle.items.length} parts · {bundle.availableStock}{' '}
                      ready
                    </span>

                    <div className="flex items-center gap-1.5">
                      <Link href={`/admin/bundles/${bundle.slug}/edit`}>
                        <Button size="sm" variant="secondary">
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(bundle.id)}
                        className="text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] hover:text-[var(--status-error)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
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
