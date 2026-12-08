'use client';

import Link from 'next/link';
import { Minus, Package, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  selectCartEstimatedSubtotal,
  selectCartItemCount,
  useCartStore,
} from '@/stores/useCartStore';
import { formatPrice } from '@/lib/format';
import { Badge, Button } from '@/components/ui/primitives';

export function CartDrawer() {
  const isOpen = useCartStore((s) => s.isDrawerOpen);
  const closeDrawer = useCartStore((s) => s.closeDrawer);
  const items = useCartStore((s) => s.items);
  const bundles = useCartStore((s) => s.bundles);
  const updateProductQuantity = useCartStore((s) => s.updateProductQuantity);
  const updateBundleQuantity = useCartStore((s) => s.updateBundleQuantity);
  const removeProduct = useCartStore((s) => s.removeProduct);
  const removeBundle = useCartStore((s) => s.removeBundle);
  const totalCount = useCartStore(selectCartItemCount);
  const subtotal = useCartStore(selectCartEstimatedSubtotal);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={closeDrawer}
      />

      {/* Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-primary)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[var(--accent-primary)]" />
            <h2 className="text-lg font-semibold">Your Cart</h2>
            <Badge tone="accent" className="font-mono-spec">
              {totalCount}
            </Badge>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close cart drawer"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {items.length === 0 && bundles.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <p className="font-medium">Your cart is empty</p>
              <p className="mt-1 max-w-xs text-sm text-[var(--text-secondary)]">
                Explore individual hardware components or configure a compatible
                custom rig in the PC Builder.
              </p>
              <div className="mt-5 flex gap-2">
                <Link href="/products" onClick={closeDrawer}>
                  <Button size="sm">Shop Parts</Button>
                </Link>
                <Link href="/builder" onClick={closeDrawer}>
                  <Button size="sm" variant="secondary">
                    Open Builder
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Bundles */}
              {bundles.map((bundle) => (
                <div
                  key={bundle.bundleId}
                  className="flex gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                >
                  <img
                    src={bundle.coverImageUrl}
                    alt={bundle.name}
                    className="h-16 w-16 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Badge tone="amber" className="mb-1 text-[10px]">
                          <Package className="h-3 w-3" /> Bundle · Save{' '}
                          {formatPrice(bundle.savingsAmount)}
                        </Badge>
                        <Link
                          href={`/bundles/${bundle.slug}`}
                          onClick={closeDrawer}
                          className="block truncate text-sm font-semibold hover:text-[var(--accent-primary)]"
                        >
                          {bundle.name}
                        </Link>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeBundle(bundle.bundleId)}
                        className="cursor-pointer text-[var(--text-secondary)] hover:text-[var(--status-error)]"
                        aria-label={`Remove ${bundle.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-mono-spec text-sm font-semibold text-[var(--accent-primary)]">
                        {formatPrice(bundle.bundlePrice * bundle.quantity)}
                      </span>
                      <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateBundleQuantity(
                              bundle.bundleId,
                              bundle.quantity - 1
                            )
                          }
                          className="cursor-pointer p-1 hover:text-[var(--accent-primary)]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-spec w-6 text-center text-xs">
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
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* Individual Parts */}
              {items.map((item) => (
                <div
                  key={`${item.productId}::${item.sourceLabel ?? ''}`}
                  className="flex gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                >
                  <img
                    src={
                      item.imageUrl ??
                      'https://placehold.co/120x120/28211d/f5efe6?text=Part'
                    }
                    alt={item.name}
                    className="h-16 w-16 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {item.sourceLabel && (
                          <p className="truncate text-[11px] font-medium text-[var(--accent-secondary)]">
                            {item.sourceLabel}
                          </p>
                        )}
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={closeDrawer}
                          className="block truncate text-sm font-medium hover:text-[var(--accent-primary)]"
                        >
                          {item.name}
                        </Link>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {item.brand}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          removeProduct(item.productId, item.sourceLabel)
                        }
                        className="cursor-pointer text-[var(--text-secondary)] hover:text-[var(--status-error)]"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-mono-spec text-sm font-semibold">
                        {formatPrice(item.unitPrice * item.quantity)}
                      </span>
                      <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1 py-0.5">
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
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-spec w-6 text-center text-xs">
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
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {(items.length > 0 || bundles.length > 0) && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[var(--text-secondary)]">
                Estimated Subtotal
              </span>
              <span className="font-mono-spec text-lg font-bold text-[var(--text-primary)]">
                {formatPrice(subtotal)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Live pricing, bundle discounts & free shipping ($500+) verified at
              checkout. Pay Cash on Delivery.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Link href="/cart" onClick={closeDrawer}>
                <Button variant="secondary" className="w-full">
                  View Cart
                </Button>
              </Link>
              <Link href="/checkout" onClick={closeDrawer}>
                <Button className="w-full">COD Checkout</Button>
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
