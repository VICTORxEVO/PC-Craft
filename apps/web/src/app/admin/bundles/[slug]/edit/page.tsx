'use client';

import { use } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { BundleComposerClient } from '@/components/admin/BundleComposerClient';
import { Button, EmptyState, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api-client';
import type { BundleDto } from '@/lib/types';

export default function AdminEditBundlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);

  const { data, isLoading, error } = useQuery<{ bundle: BundleDto }>({
    queryKey: ['admin', 'bundle', slug],
    queryFn: () =>
      apiFetch<{ bundle: BundleDto }>(`/bundles/${encodeURIComponent(slug)}`),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (error || !data?.bundle) {
    return (
      <EmptyState
        title="Bundle not found"
        description="This pre-built bundle may have been removed."
        action={
          <Link href="/admin/bundles">
            <Button>Back to Bundles</Button>
          </Link>
        }
      />
    );
  }

  return <BundleComposerClient mode="edit" initialBundle={data.bundle} />;
}
