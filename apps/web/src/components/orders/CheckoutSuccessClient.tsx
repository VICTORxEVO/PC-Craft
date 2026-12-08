'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Package,
  PhoneCall,
  XCircle,
} from 'lucide-react';
import {
  OrderStatusBadge,
  OrderStatusTimeline,
} from '@/components/orders/OrderStatusTimeline';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  EmptyState,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatDate, formatPrice } from '@/lib/format';
import type { OrderDto } from '@/lib/types';

export function CheckoutSuccessClient({
  orderNumber,
}: {
  orderNumber: string;
}) {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const urlToken = searchParams.get('token')?.trim() || '';
  const [resolvedToken, setResolvedToken] = useState<string>(urlToken);
  const [tokenReady, setTokenReady] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (urlToken) {
      window.sessionStorage.setItem(
        `ibuildit_order_token_${orderNumber}`,
        urlToken
      );
      setResolvedToken(urlToken);
    } else {
      const saved =
        window.sessionStorage.getItem(`ibuildit_order_token_${orderNumber}`) ??
        '';
      if (saved) setResolvedToken(saved);
    }
    setTokenReady(true);
  }, [orderNumber, urlToken]);

  const {
    data,
    isLoading,
    error,
  } = useQuery<{ order: OrderDto }>({
    queryKey: ['orders', 'receipt', orderNumber, resolvedToken],
    queryFn: () => {
      const qs = resolvedToken
        ? `?token=${encodeURIComponent(resolvedToken)}`
        : '';
      return apiFetch<{ order: OrderDto }>(
        `/orders/${encodeURIComponent(orderNumber)}${qs}`
      );
    },
    enabled: tokenReady,
    retry: false,
  });

  const cancelMutation = useMutation({
    mutationFn: async (orderId: string) => {
      return apiFetch<{ order: OrderDto }>(
        `/orders/${encodeURIComponent(orderId)}/cancel`,
        {
          method: 'PATCH',
          body: resolvedToken ? { token: resolvedToken } : {},
        }
      );
    },
    onSuccess: (res) => {
      queryClient.setQueryData(
        ['orders', 'receipt', orderNumber, resolvedToken],
        res
      );
      queryClient.invalidateQueries({ queryKey: ['orders', 'mine'] });
      toast.success('Pending COD order cancelled and stock restored.');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Unable to cancel order'
      );
    },
  });

  if (!tokenReady || isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const order = data?.order;

  if (error || !order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" />}
          title={`Order ${orderNumber} requires verification`}
          description="To protect customer privacy, guest Cash on Delivery receipts require either your magic receipt link or phone number verification."
          action={
            <Link
              href={`/orders/track?orderNumber=${encodeURIComponent(orderNumber)}`}
            >
              <Button>Verify with Phone Number</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const activeMagicToken = order.guestLookupToken || resolvedToken;
  const shareableTrackingUrl =
    typeof window !== 'undefined' && activeMagicToken
      ? `${window.location.origin}/checkout/success/${encodeURIComponent(order.orderNumber)}?token=${encodeURIComponent(activeMagicToken)}`
      : null;

  const handleCopyLink = async () => {
    if (!shareableTrackingUrl) return;
    try {
      await navigator.clipboard.writeText(shareableTrackingUrl);
      setCopiedLink(true);
      toast.success('Magic tracking link copied to clipboard');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      toast.error('Could not copy link');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      {/* Top Celebration Banner */}
      <Card className="overflow-hidden border-[color-mix(in_srgb,var(--accent-primary)_35%,var(--border-subtle))]">
        <div className="bg-[color-mix(in_srgb,var(--accent-primary)_10%,var(--bg-surface))] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--accent-primary)]">
                <CheckCircle2 className="h-4 w-4" />
                Cash on Delivery Reservation
              </div>
              <h1 className="font-display text-2xl font-bold sm:text-3xl">
                Order{' '}
                <span className="font-mono-spec text-[var(--accent-primary)]">
                  {order.orderNumber}
                </span>
              </h1>
              <p className="max-w-xl text-sm text-[var(--text-secondary)]">
                Placed on {formatDate(order.createdAt)} for{' '}
                <strong className="text-[var(--text-primary)]">
                  {order.recipientName}
                </strong>
                . Your selected components have been reserved in inventory.
              </p>
            </div>

            <div className="flex flex-col items-start gap-2 sm:items-end">
              <OrderStatusBadge status={order.status} />
              <p className="font-mono-spec text-2xl font-bold text-[var(--text-primary)]">
                {formatPrice(order.totalAmount)}
              </p>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <Banknote className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                Pay Cash Upon Courier Delivery
              </span>
            </div>
          </div>

          {order.status === 'PENDING' && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[color-mix(in_srgb,var(--accent-secondary)_40%,transparent)] bg-[var(--bg-elevated)] p-4">
              <div className="flex items-start gap-3">
                <PhoneCall className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-secondary)]" />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold text-[var(--text-primary)]">
                    48-Hour Manual Phone Verification Window
                  </p>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    Keep{' '}
                    <strong className="text-[var(--text-primary)]">
                      {order.phone}
                    </strong>{' '}
                    reachable. Our team calls to verify your address before
                    dispatch.
                    {order.expiresAt
                      ? ` Unconfirmed reservations auto-release after ${formatDate(order.expiresAt)}.`
                      : ''}
                  </p>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(order.id)}
                className="border-[color-mix(in_srgb,var(--status-error)_45%,transparent)] text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)]"
              >
                <XCircle className="h-3.5 w-3.5" />
                {cancelMutation.isPending
                  ? 'Cancelling...'
                  : 'Cancel Pending Order'}
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* COD 5-Step Progress Timeline */}
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold">
            COD Fulfillment Status
          </h2>
          <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
            <Clock className="h-3.5 w-3.5" />
            Updated {formatDate(order.updatedAt)}
          </span>
        </div>
        <OrderStatusTimeline order={order} />
      </Card>

      {/* Save Magic Link for Guests */}
      {shareableTrackingUrl && (
        <Card className="p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold">
                Save Your Direct Receipt & Tracking Link
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Bookmark or copy this private link to check status or manage
                your pending COD order anytime—or use{' '}
                <Link
                  href="/orders/track"
                  className="font-medium text-[var(--accent-primary)] underline"
                >
                  Track Order
                </Link>{' '}
                with your order number and phone.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopyLink}
              className="shrink-0"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Magic Link
                </>
              )}
            </Button>
          </div>
        </Card>
      )}

      {/* Shipping + Itemized Receipt */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="font-display text-base font-bold">
              Delivery Destination
            </h2>
          </div>
          <dl className="space-y-2.5 text-sm">
            <div>
              <dt className="text-xs text-[var(--text-secondary)]">
                Recipient
              </dt>
              <dd className="font-medium">{order.recipientName}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-secondary)]">
                Verification Phone
              </dt>
              <dd className="font-mono-spec font-medium">{order.phone}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-secondary)]">Address</dt>
              <dd className="font-medium">
                {order.streetAddress}, {order.city}
                {order.postalCode ? ` ${order.postalCode}` : ''}
              </dd>
            </div>
            {order.deliveryNotes && (
              <div>
                <dt className="text-xs text-[var(--text-secondary)]">
                  Courier Notes
                </dt>
                <dd className="text-xs text-[var(--text-primary)]">
                  {order.deliveryNotes}
                </dd>
              </div>
            )}
          </dl>

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Subtotal</span>
              <span className="font-mono-spec">
                {formatPrice(order.subtotal)}
              </span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-[var(--status-ok)]">
                <span>Bundle Savings</span>
                <span className="font-mono-spec font-semibold">
                  -{formatPrice(order.discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Shipping</span>
              <span className="font-mono-spec">
                {order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2 text-base font-bold">
              <span>Total Cash Due</span>
              <span className="font-mono-spec text-[var(--accent-primary)]">
                {formatPrice(order.totalAmount)}
              </span>
            </div>
          </div>
        </Card>

        <Card className="space-y-4 p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="font-display text-base font-bold">
                Reserved Hardware ({order.items.length} line items)
              </h2>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0"
              >
                <img
                  src={
                    item.primaryImageUrl ??
                    'https://placehold.co/96x96/28211d/f5efe6?text=Part'
                  }
                  alt={item.productName}
                  className="h-14 w-14 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.category && (
                      <Badge className="text-[10px]">
                        <CategoryIcon
                          category={item.category}
                          className="h-3 w-3"
                        />
                        {item.category.replace('_', ' ')}
                      </Badge>
                    )}
                    {item.sourceLabel && (
                      <Badge tone="amber" className="text-[10px]">
                        {item.sourceLabel}
                      </Badge>
                    )}
                  </div>
                  {item.productSlug ? (
                    <Link
                      href={`/products/${item.productSlug}`}
                      className="mt-1 block truncate text-sm font-semibold hover:text-[var(--accent-primary)]"
                    >
                      {item.productName}
                    </Link>
                  ) : (
                    <p className="mt-1 truncate text-sm font-semibold">
                      {item.productName}
                    </p>
                  )}
                  <p className="font-mono-spec text-xs text-[var(--text-secondary)]">
                    SKU {item.productSku} · Qty {item.quantity} ×{' '}
                    {formatPrice(item.unitPrice)}
                  </p>
                </div>
                <span className="font-mono-spec shrink-0 text-sm font-bold">
                  {formatPrice(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link href="/products">
          <Button variant="secondary">Continue Browsing Hardware</Button>
        </Link>
        <Link href="/builder">
          <Button variant="outline">Open PC Builder</Button>
        </Link>
      </div>
    </div>
  );
}
