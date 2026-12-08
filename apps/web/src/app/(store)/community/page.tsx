import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CommunityGalleryClient } from '@/components/community/CommunityGalleryClient';
import { Skeleton } from '@/components/ui/primitives';

export const metadata: Metadata = {
  title: 'Community PC Build Showcase | I Build It',
  description:
    'Browse, upvote, and clone real custom PC rigs engineered by the I Build It community.',
};

export default function CommunityPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
          <Skeleton className="h-24 w-96" />
          <Skeleton className="h-24 w-full" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        </div>
      }
    >
      <CommunityGalleryClient />
    </Suspense>
  );
}
