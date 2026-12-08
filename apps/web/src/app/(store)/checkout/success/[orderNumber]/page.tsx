import { Suspense } from 'react';
import { CheckoutSuccessClient } from '@/components/orders/CheckoutSuccessClient';
import { Skeleton } from '@/components/ui/primitives';

export default async function CheckoutSuccessPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      }
    >
      <CheckoutSuccessClient orderNumber={decodeURIComponent(orderNumber)} />
    </Suspense>
  );
}
