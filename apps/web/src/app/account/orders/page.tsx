'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowRight,
  Banknote,
  MapPin,
  Package,
  XCircle,
} from 'lucide-react';
import { OrderStatusBadge } from '@/components/orders/OrderStatusTimeline';
import {
  Button,
  Card,
  EmptyState,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatDate, formatPrice } from '@/lib/format';
import type { OrderDto } from '@/lib/types';

export default function AccountOrdersPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{ items: OrderDto[] }>({
    queryKey: ['orders', 'mine'],
    queryFn: () => apiFetch<{ items: OrderDto[] }>('/orders/mine'),
  });

  const cancelMutation = useMutation({
    mutationFn: (orderId: string) =>
      apiFetch<{ order: OrderDto }>(`/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'PATCH',
        body: {},
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders', 'mine'] });
      toast.success('Pending COD order cancelled & stock restored.');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Unable to cancel order'
      );
    },
  });

  const orders = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">My COD Orders</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Track live fulfillment milestones, inspect itemized hardware receipts,
          or cancel unconfirmed pending orders.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No Cash on Delivery orders yet"
          description="When you place a hardware or custom rig order while signed in, it will appear here with real-time fulfillment status."
          action={
            <div className="flex gap-2">
              <Link href="/products">
                <Button>Shop Hardware</Button>
              </Link>
              <Link href="/builder">
                <Button variant="secondary">Build a PC</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id} className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/checkout/success/${encodeURIComponent(order.orderNumber)}`}
                      className="font-mono-spec text-base font-bold text-[var(--accent-primary)] hover:underline"
                    >
                      {order.orderNumber}
                    </Link>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <span>Placed {formatDate(order.createdAt)}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {order.city}
                    </span>
                    <span>·</span>
                    <span>{order.items.length} line items</span>
                  </p>
                </div>

                <div className="flex flex-col items-start gap-1 sm:items-end">
                  <span className="font-mono-spec text-lg font-bold">
                    {formatPrice(order.totalAmount)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                    <Banknote className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                    Cash on Delivery
                  </span>
                </div>
              </div>

              {/* Item preview strip */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  {order.items.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
                    >
                      <img
                        src={
                          item.primaryImageUrl ??
                          'https://placehold.co/64x64/28211d/f5efe6?text=Part'
                        }
                        alt={item.productName}
                        className="h-7 w-7 rounded-md object-cover"
                      />
                      <span className="max-w-44 truncate font-medium">
                        {item.productName}
                      </span>
                      <span className="font-mono-spec text-[var(--text-secondary)]">
                        ×{item.quantity}
                      </span>
                    </div>
                  ))}
                  {order.items.length > 5 && (
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      +{order.items.length - 5} more
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {order.status === 'PENDING' && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate(order.id)}
                      className="border-[color-mix(in_srgb,var(--status-error)_45%,transparent)] text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)]"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel Order
                    </Button>
                  )}
                  <Link
                    href={`/checkout/success/${encodeURIComponent(order.orderNumber)}`}
                  >
                    <Button variant="secondary" size="sm">
                      View Receipt & Timeline
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
