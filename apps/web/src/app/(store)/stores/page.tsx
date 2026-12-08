'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ExternalLink,
  MapPin,
  Search,
  Store,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api-client';
import type { MerchantDto } from '@/lib/types';

export default function MoroccanStoresPage() {
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery<{ items: MerchantDto[] }>({
    queryKey: ['public-merchants'],
    queryFn: () => apiFetch<{ items: MerchantDto[] }>('/merchants'),
  });

  const merchants = (data?.items ?? []).filter((m) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      (m.city ?? '').toLowerCase().includes(q) ||
      m.websiteUrl.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-secondary)]">
            Verified Moroccan Retailers
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold sm:text-4xl">
            Moroccan PC Hardware Stores ({data?.items.length ?? 42})
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
            Browse all indexed Moroccan PC hardware shops across Casablanca,
            Rabat, Marrakech, Tangier, Agadir, Salé, Fez, and online.
          </p>
        </div>

        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by store name or city (e.g., Rabat)..."
            className="pl-10"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : merchants.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title="No Moroccan stores matched your search"
          description="Try clearing your city or store name filter."
          action={
            <Button variant="secondary" onClick={() => setSearch('')}>
              Show All Stores
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {merchants.map((merchant) => (
            <Card key={merchant.id} className="flex flex-col gap-3 p-5">
              <div className="flex items-start gap-3">
                <img
                  src={
                    merchant.logoUrl ??
                    'https://placehold.co/80x80/28211d/f5efe6?text=MA'
                  }
                  alt={merchant.name}
                  className="h-12 w-12 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display truncate text-base font-bold">
                    {merchant.name}
                  </h2>
                  {merchant.city && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                      <MapPin className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                      <span className="truncate">{merchant.city}</span>
                    </p>
                  )}
                </div>
              </div>

              {merchant.deliveryNotes && (
                <p className="text-xs text-[var(--text-secondary)]">
                  {merchant.deliveryNotes}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5 text-xs">
                <Badge tone="amber" className="font-mono-spec text-[10px]">
                  {merchant.offersCount ?? 0} tracked parts
                </Badge>
                <Badge tone="ok" className="font-mono-spec text-[10px]">
                  {merchant.inStockOffersCount ?? 0} in stock
                </Badge>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <a
                  href={merchant.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
                >
                  Visit Website
                  <ExternalLink className="h-3 w-3" />
                </a>

                <Link href={`/products?merchantSlug=${merchant.slug}`}>
                  <Button size="sm" variant="secondary">
                    View Offers
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
