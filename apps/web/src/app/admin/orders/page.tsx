import { Suspense } from 'react';
import { AdminOrdersClient } from '@/components/admin/AdminOrdersClient';
import { Skeleton } from '@/components/ui/primitives';

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      }
    >
      <AdminOrdersClient />
    </Suspense>
  );
}
