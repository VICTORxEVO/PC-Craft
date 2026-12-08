import { Suspense } from 'react';
import { PcBuilderClient } from '@/components/builder/PcBuilderClient';
import { Skeleton } from '@/components/ui/primitives';

export const metadata = {
  title: 'Interactive PC Builder — I Build It',
  description:
    'Configure an 8-slot custom PC with real-time socket, memory, clearance, and wattage compatibility checks.',
};

export default function BuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      }
    >
      <PcBuilderClient />
    </Suspense>
  );
}
