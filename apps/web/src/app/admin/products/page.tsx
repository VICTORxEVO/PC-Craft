'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Search,
  Star,
} from 'lucide-react';
import { BUILDER_SLOTS, type HardwareCategory } from '@ibuildit/shared';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  EmptyState,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatPrice } from '@/lib/format';
import type { ProductListResponse } from '@/lib/types';

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<HardwareCategory | 'ALL'>('ALL');
  const [page, setPage] = useState(1);

  const params = new URLSearchParams();
  params.set('includeInactive', 'true');
  params.set('page', String(page));
  params.set('limit', '15');
  params.set('sort', 'newest');
  if (category !== 'ALL') params.set('category', category);
  if (search.trim()) params.set('q', search.trim());

  const { data, isLoading } = useQuery<ProductListResponse>({
    queryKey: ['admin', 'products', category, search.trim(), page],
    queryFn: () =>
      apiFetch<ProductListResponse>(`/products?${params.toString()}`),
  });

  const deleteMutation = useMutation({
    mutationFn: (productId: string) =>
      apiFetch<{
        id: string;
        deleted?: boolean;
        archived?: boolean;
        message?: string;
      }>(`/products/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      toast.success(
        res.archived
          ? 'Product archived (preserved for existing orders/builds)'
          : 'Product permanently deleted'
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to remove product'
      );
    },
  });

  const products = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-secondary)]">
            Inventory Management
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">
            Hardware Products
          </h1>
        </div>
        <Link href="/admin/products/new">
          <Button>
            <Plus className="h-4 w-4" />
            Add Hardware Part
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by product name, brand, or SKU..."
              className="pl-9"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as HardwareCategory | 'ALL');
                setPage(1);
              }}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value="ALL">All 8 Hardware Categories</option>
              {BUILDER_SLOTS.map((slot) => (
                <option key={slot.category} value={slot.category}>
                  {slot.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end text-xs text-[var(--text-secondary)] md:col-span-2">
            {pagination ? `${pagination.total} parts` : ''}
          </div>
        </div>
      </Card>

      {/* Product Table */}
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          title="No matching hardware products"
          description="Try clearing your search or category filter, or add a new PC component to the catalog."
          action={
            <Link href="/admin/products/new">
              <Button>Add Hardware Part</Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3">Component</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {products.map((product) => (
                  <tr
                    key={product.id}
                    className="transition-colors hover:bg-[var(--bg-elevated)]/60"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            product.primaryImageUrl ??
                            'https://placehold.co/80x80/28211d/f5efe6?text=Part'
                          }
                          alt={product.name}
                          className="h-11 w-11 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="max-w-xs truncate font-semibold">
                              {product.name}
                            </p>
                            {product.isFeatured && (
                              <Star className="h-3.5 w-3.5 shrink-0 fill-[var(--accent-secondary)] text-[var(--accent-secondary)]" />
                            )}
                          </div>
                          <p className="font-mono-spec text-xs text-[var(--text-secondary)]">
                            {product.brand} · {product.sku}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <Badge>
                        <CategoryIcon
                          category={product.category}
                          className="h-3.5 w-3.5"
                        />
                        {product.category.replace('_', ' ')}
                      </Badge>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-mono-spec">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {formatPrice(product.effectivePrice)}
                        </p>
                        {product.discountPrice != null && (
                          <p className="text-[11px] text-[var(--text-secondary)] line-through">
                            {formatPrice(product.price)}
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          product.stock === 0
                            ? 'error'
                            : product.stock <= 5
                              ? 'warn'
                              : 'ok'
                        }
                        className="font-mono-spec"
                      >
                        {product.stock}
                      </Badge>
                    </td>

                    <td className="px-4 py-3">
                      <Badge tone={product.isActive ? 'ok' : 'default'}>
                        {product.isActive ? 'Active' : 'Archived'}
                      </Badge>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link href={`/admin/products/${product.slug}/edit`}>
                          <Button size="sm" variant="secondary">
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        </Link>
                        {product.isActive && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={deleteMutation.isPending}
                            onClick={() => deleteMutation.mutate(product.id)}
                            className="text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] hover:text-[var(--status-error)]"
                            title="Archive or delete product"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-3 text-xs">
              <span className="text-[var(--text-secondary)]">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= pagination.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
