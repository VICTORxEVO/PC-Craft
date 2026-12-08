'use client';

import { use } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ProductFormClient } from '@/components/admin/ProductFormClient';
import { Button, EmptyState, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api-client';
import type { ProductDetailResponse } from '@/lib/types';

export default function AdminEditProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);

  const { data, isLoading, error } = useQuery<ProductDetailResponse>({
    queryKey: ['admin', 'product', slug],
    queryFn: () =>
      apiFetch<ProductDetailResponse>(
        `/products/${encodeURIComponent(slug)}`
      ),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !data?.product) {
    return (
      <EmptyState
        title="Product not found"
        description="This hardware product may have been permanently deleted."
        action={
          <Link href="/admin/products">
            <Button>Back to Products</Button>
          </Link>
        }
      />
    );
  }

  return <ProductFormClient mode="edit" initialProduct={data.product} />;
}
