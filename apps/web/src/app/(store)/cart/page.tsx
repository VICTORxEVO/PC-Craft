'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Minus,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  Wrench,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  EmptyState,
  Skeleton,
} from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api-client';
import { formatPrice } from '@/lib/format';
import type { OrderQuoteDto } from '@/lib/types';
import {
  selectCartEstimatedSubtotal,
  useCartStore,
} from '@/stores/useCartStore';

export default function CartPage() {
  const items = useCartStore((s) => s.items);
  const bundles = useCartStore((s) => s.bundles);
  const updateProductQuantity = useCartStore((s) => s.updateProductQuantity);
  const updateBundleQuantity = useCartStore((s) => s.updateBundleQuantity);
  const removeProduct = useCartStore((s) => s.removeProduct);
  const removeBundle = useCartStore((s) => s.removeBundle);
  const clearCart = useCartStore((s) => s.clearCart);
  const estimatedSubtotal = useCartStore(selectCartEstimatedSubtotal);

  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);

  const hasCartContent = items.length > 0 || bundles.length > 0;

  const quotePayload = {
    items: items.map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
      ...(i.sourceLabel ? { sourceLabel: i.sourceLabel } : {}),
    })),
    bundles: bundles.map((b) => ({
      bundleId: b.bundleId,
      quantity: b.quantity,
    })),
  };

  const {
    data: quoteData,
    isFetching: isQuoting,
    refetch: refetchQuote,
  } = useQuery<{ quote: OrderQuoteDto }>({
    queryKey: ['orders', 'quote', quotePayload],
    queryFn: () =>
      apiFetch<{ quote: OrderQuoteDto }>('/orders/quote', {
        method: 'POST',
        body: quotePayload,
      }),
    enabled: hydrated && hasCartContent,
    staleTime: 10_000,
  });

  const quote = quoteData?.quote;

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-56" />
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <Skeleton className="h-96 lg:col-span-8" />
          <Skeleton className="h-80 lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (!hasCartContent) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" />}
          title="Your workbench cart is empty"
          description="Add individual PC components from the catalog, pick a discounted pre-built bundle, or engineer a custom rig in the 8-slot PC Builder."
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href="/products">
                <Button>Browse Hardware</Button>
              </Link>
              <Link href="/builder">
                <Button variant="secondary">
                  <Wrench className="h-4 w-4" />
                  Open PC Builder
                </Button>
              </Link>
              <Link href="/bundles">
                <Button variant="outline">View Bundles</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const pricing = quote?.pricing;
  const freeShipProgress = pricing
    ? Math.min(
        100,
        Math.round(
          (pricing.netMerchandiseTotal /
            Math.max(1, pricing.freeShippingThreshold)) *
            100
        )
      )
    : Math.min(100, Math.round((estimatedSubtotal / 500) * 100));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-secondary)]">
            Live Inventory Quote
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">
            Shopping Cart
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetchQuote()}
            disabled={isQuoting}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isQuoting ? 'animate-spin' : ''}`}
            />
            Refresh Live Prices
          </Button>
          <Button variant="outline" size="sm" onClick={clearCart}>
            <Trash2 className="h-3.5 w-3.5" />
            Clear Cart
          </Button>
        </div>
      </div>

      {/* Free Shipping Progress Banner */}
      <Card className="mt-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-2 font-medium">
            <Truck className="h-4 w-4 text-[var(--accent-primary)]" />
            {pricing && pricing.amountUntilFreeShipping === 0 ? (
              <span>
                You unlocked{' '}
                <strong className="text-[var(--status-ok)]">
                  FREE insured courier shipping
                </strong>
                !
              </span>
            ) : (
              <span>
                Add{' '}
                <strong className="font-mono-spec text-[var(--accent-primary)]">
                  {formatPrice(
                    pricing?.amountUntilFreeShipping ??
                      Math.max(0, 500 - estimatedSubtotal)
                  )}
                </strong>{' '}
                more to unlock FREE courier shipping ($500+ threshold).
              </span>
            )}
          </div>
          <span className="font-mono-spec text-xs text-[var(--text-secondary)]">
            {freeShipProgress}%
          </span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[var(--bg-muted)]">
          <div
            className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
            style={{ width: `${freeShipProgress}%` }}
          />
        </div>
      </Card>

      {/* Live Stock / Availability Issues */}
      {quote && quote.issues.length > 0 && (
        <div className="mt-4 rounded-2xl border border-[color-mix(in_srgb,var(--status-error)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-error)]" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--status-error)]">
                Action Required Before Checkout
              </p>
              <ul className="list-inside list-disc space-y-1 text-xs text-[var(--text-primary)]">
                {quote.issues.map((issue, i) => (
                  <li key={`${issue.type}-${i}`}>{issue.message}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* Left Column: Bundles & Individual Components */}
        <div className="space-y-6 lg:col-span-8">
          {bundles.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Pre-Built Rig Bundles ({bundles.length})
              </h2>
              {bundles.map((bundle) => {
                const liveBundle = quote?.bundles.find(
                  (qb) => qb.bundleId === bundle.bundleId
                );
                const unitPrice =
                  liveBundle?.unitBundlePrice ?? bundle.bundlePrice;
                const unitSavings =
                  liveBundle?.unitSavings ?? bundle.savingsAmount;

                return (
                  <Card key={bundle.bundleId} className="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <img
                        src={bundle.coverImageUrl}
                        alt={bundle.name}
                        className="h-24 w-24 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="amber">
                            <Package className="h-3 w-3" />
                            Bundle · Save {formatPrice(unitSavings)} each
                          </Badge>
                          <Badge>{bundle.targetTier}</Badge>
                        </div>
                        <Link
                          href={`/bundles/${bundle.slug}`}
                          className="mt-1.5 block text-base font-semibold hover:text-[var(--accent-primary)]"
                        >
                          {bundle.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          Parts value:{' '}
                          <span className="font-mono-spec line-through">
                            {formatPrice(
                              liveBundle?.unitPartsSum ?? bundle.partsTotal
                            )}
                          </span>{' '}
                          · Bundle price:{' '}
                          <span className="font-mono-spec font-medium text-[var(--text-primary)]">
                            {formatPrice(unitPrice)}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                        <span className="font-mono-spec text-lg font-bold text-[var(--accent-primary)]">
                          {formatPrice(unitPrice * bundle.quantity)}
                        </span>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-1">
                            <button
                              type="button"
                              onClick={() =>
                                updateBundleQuantity(
                                  bundle.bundleId,
                                  bundle.quantity - 1
                                )
                              }
                              className="cursor-pointer p-1 hover:text-[var(--accent-primary)]"
                              aria-label="Decrease bundle quantity"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="font-mono-spec w-7 text-center text-xs font-semibold">
                              {bundle.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateBundleQuantity(
                                  bundle.bundleId,
                                  bundle.quantity + 1
                                )
                              }
                              className="cursor-pointer p-1 hover:text-[var(--accent-primary)]"
                              aria-label="Increase bundle quantity"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeBundle(bundle.bundleId)}
                            className="cursor-pointer rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--status-error)]"
                            aria-label={`Remove ${bundle.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </section>
          )}

          {items.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Hardware Components ({items.length})
              </h2>
              {items.map((item) => {
                const liveItem = quote?.items.find(
                  (qi) =>
                    qi.productId === item.productId &&
                    (qi.sourceLabel ?? '') === (item.sourceLabel ?? '')
                );
                const unitPrice = liveItem?.unitPrice ?? item.unitPrice;
                const stock = liveItem?.product.stock;

                return (
                  <Card
                    key={`${item.productId}::${item.sourceLabel ?? ''}`}
                    className="p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <img
                        src={
                          item.imageUrl ??
                          'https://placehold.co/120x120/28211d/f5efe6?text=Part'
                        }
                        alt={item.name}
                        className="h-20 w-20 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge>
                            <CategoryIcon
                              category={item.category}
                              className="h-3 w-3"
                            />
                            {item.category.replace('_', ' ')}
                          </Badge>
                          {item.sourceLabel && (
                            <Badge tone="accent">{item.sourceLabel}</Badge>
                          )}
                          {stock !== undefined && (
                            <Badge tone={stock >= item.quantity ? 'ok' : 'error'}>
                              {stock > 0 ? `${stock} in stock` : 'Out of stock'}
                            </Badge>
                          )}
                        </div>
                        <Link
                          href={`/products/${item.slug}`}
                          className="mt-1.5 block text-base font-semibold hover:text-[var(--accent-primary)]"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {item.brand} ·{' '}
                          <span className="font-mono-spec">
                            {formatPrice(unitPrice)} each
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                        <span className="font-mono-spec text-base font-bold text-[var(--text-primary)]">
                          {formatPrice(unitPrice * item.quantity)}
                        </span>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-1">
                            <button
                              type="button"
                              onClick={() =>
                                updateProductQuantity(
                                  item.productId,
                                  item.quantity - 1,
                                  item.sourceLabel
                                )
                              }
                              className="cursor-pointer p-1 hover:text-[var(--accent-primary)]"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="font-mono-spec w-7 text-center text-xs font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateProductQuantity(
                                  item.productId,
                                  item.quantity + 1,
                                  item.sourceLabel
                                )
                              }
                              className="cursor-pointer p-1 hover:text-[var(--accent-primary)]"
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              removeProduct(item.productId, item.sourceLabel)
                            }
                            className="cursor-pointer rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--status-error)]"
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </section>
          )}
        </div>

        {/* Right Column: Authoritative Order Summary */}
        <div className="lg:col-span-4">
          <Card className="sticky top-24 space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Order Summary</h2>
              {isQuoting && (
                <span className="text-xs text-[var(--text-secondary)]">
                  Syncing...
                </span>
              )}
            </div>

            <div className="space-y-2.5 border-y border-[var(--border-subtle)] py-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">
                  Parts & Merchandise
                </span>
                <span className="font-mono-spec font-medium">
                  {formatPrice(pricing?.subtotal ?? estimatedSubtotal)}
                </span>
              </div>

              {(pricing?.discountAmount ?? 0) > 0 && (
                <div className="flex items-center justify-between text-[var(--status-ok)]">
                  <span>Bundle Savings</span>
                  <span className="font-mono-spec font-semibold">
                    -{formatPrice(pricing!.discountAmount)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">
                  Insured Courier Shipping
                </span>
                <span className="font-mono-spec font-medium">
                  {pricing ? (
                    pricing.shippingFee === 0 ? (
                      <span className="text-[var(--status-ok)]">FREE</span>
                    ) : (
                      formatPrice(pricing.shippingFee)
                    )
                  ) : (
                    'Calculated live'
                  )}
                </span>
              </div>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-base font-semibold">Total Due on Delivery</span>
              <span className="font-mono-spec text-2xl font-bold text-[var(--accent-primary)]">
                {formatPrice(pricing?.totalAmount ?? estimatedSubtotal)}
              </span>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <Banknote className="h-4 w-4 text-[var(--accent-secondary)]" />
                Cash on Delivery (COD) Only
              </div>
              <p className="mt-1 leading-relaxed">
                No credit card required online. Reserve your parts now, confirm
                by phone within 48h, and pay cash upon courier handover.
              </p>
            </div>

            {quote && !quote.isValidForCheckout ? (
              <Button className="w-full" size="lg" disabled>
                Resolve Stock Issues Above
              </Button>
            ) : (
              <Link href="/checkout" className="block">
                <Button className="w-full" size="lg">
                  Proceed to COD Checkout
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            )}

            <div className="flex items-center justify-center gap-2 pt-1 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--status-ok)]" />
              Server-verified pricing & atomic stock reservation
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
