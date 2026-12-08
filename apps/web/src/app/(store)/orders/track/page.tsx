import { Suspense } from 'react';
import { OrderTrackClient } from '@/components/orders/OrderTrackClient';
import { Skeleton } from '@/components/ui/primitives';

export const metadata = {
  title: 'Track COD Order | I Build It',
  description:
    'Look up your Cash on Delivery hardware order status using your order number and phone number.',
};

export default function OrderTrackPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      }
    >
      <OrderTrackClient />
    </Suspense>
  );
}
