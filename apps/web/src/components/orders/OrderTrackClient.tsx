'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Banknote,
  MapPin,
  Package,
  Search,
  Truck,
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
  Input,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatDate, formatPrice } from '@/lib/format';
import type { OrderDto } from '@/lib/types';

export function OrderTrackClient() {
  const searchParams = useSearchParams();
  const initialOrderNumber = searchParams.get('orderNumber')?.trim() ?? '';
  const initialToken = searchParams.get('token')?.trim() ?? '';

  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const runLookup = async (
    targetOrderNumber: string,
    opts: { phone?: string; token?: string }
  ) => {
    setErrorMessage(null);
    setIsSearching(true);
    try {
      const params = new URLSearchParams();
      if (opts.token) params.set('token', opts.token);
      if (opts.phone) params.set('phone', opts.phone);
      const qs = params.toString() ? `?${params.toString()}` : '';

      const res = await apiFetch<{ order: OrderDto }>(
        `/orders/${encodeURIComponent(targetOrderNumber.trim())}${qs}`
      );
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Could not locate an order matching those details.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber && initialToken) {
      void runLookup(initialOrderNumber, { token: initialToken });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOrderNumber, initialToken]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim()) return;
    void runLookup(orderNumber, { phone: phone.trim() });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)]">
          <Truck className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">
          Track Your Cash on Delivery Order
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--text-secondary)]">
          Enter your order number (for example{' '}
          <span className="font-mono-spec text-[var(--text-primary)]">
            IBI-2026-XXXXXX
          </span>
          ) and the phone number used at checkout to check live COD status.
        </p>
      </div>

      <Card className="p-6">
        <form
          onSubmit={handleSubmit}
          className="grid gap-4 sm:grid-cols-12 sm:items-end"
        >
          <div className="sm:col-span-5">
            <label className="mb-1.5 block text-xs font-semibold">
              Order Number *
            </label>
            <Input
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="IBI-2026-849201"
              className="font-mono-spec uppercase"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="mb-1.5 block text-xs font-semibold">
              Checkout Phone Number *
            </label>
            <Input
              required
              type="tel"
              minLength={6}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 555 234 5678"
            />
          </div>

          <div className="sm:col-span-2">
            <Button
              type="submit"
              className="w-full"
              disabled={isSearching}
            >
              <Search className="h-4 w-4" />
              {isSearching ? '...' : 'Track'}
            </Button>
          </div>
        </form>

        {errorMessage && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[color-mix(in_srgb,var(--status-error)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] p-3.5 text-xs text-[var(--status-error)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </Card>

      {order && (
        <div className="space-y-6">
          <Card className="space-y-5 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Placed {formatDate(order.createdAt)}
                </p>
                <h2 className="font-mono-spec mt-0.5 text-xl font-bold text-[var(--accent-primary)]">
                  {order.orderNumber}
                </h2>
              </div>
              <div className="flex flex-col items-start gap-1.5 sm:items-end">
                <OrderStatusBadge status={order.status} />
                <span className="font-mono-spec inline-flex items-center gap-1 text-base font-bold">
                  <Banknote className="h-4 w-4 text-[var(--accent-secondary)]" />
                  {formatPrice(order.totalAmount)} COD
                </span>
              </div>
            </div>

            <OrderStatusTimeline order={order} />
          </Card>

          <div className="grid gap-6 md:grid-cols-12">
            <Card className="space-y-3 p-5 md:col-span-5">
              <div className="flex items-center gap-2 text-sm font-bold">
                <MapPin className="h-4 w-4 text-[var(--accent-primary)]" />
                Delivery Summary
              </div>
              <div className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--text-primary)]">
                  {order.recipientName}
                </p>
                <p>
                  {order.streetAddress}, {order.city}
                  {order.postalCode ? ` ${order.postalCode}` : ''}
                </p>
                <p className="font-mono-spec">Phone: {order.phone}</p>
              </div>
            </Card>

            <Card className="space-y-3 p-5 md:col-span-7">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Package className="h-4 w-4 text-[var(--accent-primary)]" />
                Items ({order.items.length})
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {item.category && (
                          <CategoryIcon
                            category={item.category}
                            className="h-3.5 w-3.5 text-[var(--accent-primary)]"
                          />
                        )}
                        {item.productSlug ? (
                          <Link
                            href={`/products/${item.productSlug}`}
                            className="truncate font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                          >
                            {item.productName}
                          </Link>
                        ) : (
                          <span className="truncate font-semibold text-[var(--text-primary)]">
                            {item.productName}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[var(--text-secondary)]">
                        Qty {item.quantity} × {formatPrice(item.unitPrice)}
                        {item.sourceLabel ? ` · ${item.sourceLabel}` : ''}
                      </p>
                    </div>
                    <span className="font-mono-spec shrink-0 font-semibold">
                      {formatPrice(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
