import { Suspense } from 'react';
import { ProductCatalogClient } from '@/components/product/ProductCatalogClient';
import { Skeleton } from '@/components/ui/primitives';

export const metadata = {
  title: 'PC Hardware Catalog — I Build It',
  description:
    'Browse CPUs, Coolers, Motherboards, RAM, Storage, GPUs, Cases, and PSUs with live technical spec filters.',
};

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <Skeleton className="mb-6 h-12 w-64" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-80 w-full" />
            ))}
          </div>
        </div>
      }
    >
      <ProductCatalogClient />
    </Suspense>
  );
}
