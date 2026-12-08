'use client';

import Link from 'next/link';
import { Heart } from 'lucide-react';
import { ProductCard } from '@/components/product/ProductCard';
import { Button, EmptyState, Skeleton } from '@/components/ui/primitives';
import { useWishlist } from '@/hooks/useWishlist';

export default function AccountWishlistPage() {
  const { items, isLoading } = useWishlist();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">My Hardware Wishlist</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Keep track of GPUs, processors, and cases you are eyeing for your next
          upgrade.
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="Your wishlist is empty"
          description="Tap the heart icon on any component in the catalog or product page to save it here."
          action={
            <Link href="/products">
              <Button>Browse Hardware Catalog</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((entry) => (
            <ProductCard key={entry.id} product={entry.product} />
          ))}
        </div>
      )}
    </div>
  );
}
