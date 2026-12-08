'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  MapPin,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
import { ShippingDetailsInputSchema } from '@ibuildit/shared';
import { useAuth } from '@/components/providers/AppProviders';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatPrice } from '@/lib/format';
import type { OrderDto, OrderQuoteDto } from '@/lib/types';
import { useCartStore } from '@/stores/useCartStore';

export default function CheckoutPage() {
  const router = useRouter();
  const { user } = useAuth();

  const items = useCartStore((s) => s.items);
  const bundles = useCartStore((s) => s.bundles);
  const clearCart = useCartStore((s) => s.clearCart);

  const [hydrated, setHydrated] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [city, setCity] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [prefilledForUserId, setPrefilledForUserId] = useState<string | null>(
    null
  );

  const [formError, setFormError] = useState<string | null>(null);
  const [driftQuote, setDriftQuote] = useState<OrderQuoteDto | null>(null);
  const [driftNotice, setDriftNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderPlacedRedirecting, setOrderPlacedRedirecting] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  // Auto-prefill shipping fields when signed-in customer loads checkout
  useEffect(() => {
    if (user && prefilledForUserId !== user.id) {
      setRecipientName((prev) => prev || user.name || '');
      setPhone((prev) => prev || user.phone || '');
      setCity((prev) => prev || user.city || '');
      setStreetAddress((prev) => prev || user.streetAddress || '');
      setPrefilledForUserId(user.id);
    }
  }, [user, prefilledForUserId]);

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
    data: fetchedQuoteData,
    isLoading: isQuoteLoading,
    refetch: refetchQuote,
  } = useQuery<{ quote: OrderQuoteDto }>({
    queryKey: ['orders', 'checkout-quote', quotePayload],
    queryFn: async () => {
      const res = await apiFetch<{ quote: OrderQuoteDto }>('/orders/quote', {
        method: 'POST',
        body: quotePayload,
      });
      setDriftQuote(null);
      return res;
    },
    enabled: hydrated && hasCartContent && !orderPlacedRedirecting,
    staleTime: 8_000,
  });

  const activeQuote = driftQuote ?? fetchedQuoteData?.quote ?? null;

  const handlePlaceCodOrder = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setDriftNotice(null);

    if (!activeQuote) {
      toast.error('Waiting for live price quote before placing order.');
      return;
    }

    const parsedShipping = ShippingDetailsInputSchema.safeParse({
      recipientName,
      phone,
      guestEmail: user ? undefined : guestEmail.trim() || undefined,
      city,
      streetAddress,
      postalCode: postalCode.trim() || undefined,
      deliveryNotes: deliveryNotes.trim() || undefined,
    });

    if (!parsedShipping.success) {
      const firstIssue = parsedShipping.error.issues[0];
      setFormError(
        firstIssue
          ? `${firstIssue.path.join('.') || 'Shipping'}: ${firstIssue.message}`
          : 'Please check your shipping details.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiFetch<{ order: OrderDto }>('/orders/cod', {
        method: 'POST',
        body: {
          items: quotePayload.items,
          bundles: quotePayload.bundles,
          expectedTotalAmount: activeQuote.pricing.totalAmount,
          shipping: parsedShipping.data,
        },
      });

      const created = res.order;
      if (typeof window !== 'undefined' && created.guestLookupToken) {
        window.sessionStorage.setItem(
          `ibuildit_order_token_${created.orderNumber}`,
          created.guestLookupToken
        );
      }

      setOrderPlacedRedirecting(true);
      clearCart();
      toast.success(`COD Order ${created.orderNumber} placed!`);

      const successUrl = created.guestLookupToken
        ? `/checkout/success/${encodeURIComponent(created.orderNumber)}?token=${encodeURIComponent(created.guestLookupToken)}`
        : `/checkout/success/${encodeURIComponent(created.orderNumber)}`;

      router.push(successUrl);
    } catch (err) {
      if (err instanceof ApiError) {
        const detailsObj = (err.details ?? {}) as { quote?: OrderQuoteDto };
        if (detailsObj.quote) {
          setDriftQuote(detailsObj.quote);
        }
        if (err.code === 'PRICE_DRIFT') {
          setDriftNotice(
            'Part pricing or shipping updated since your quote loaded. Review the refreshed total on the right and click "Place Cash on Delivery Order" again to confirm.'
          );
          toast.warning('Order total refreshed — please confirm updated quote.');
        } else {
          setFormError(err.message);
          toast.error(err.message);
        }
      } else {
        setFormError('Unexpected network error while placing your order.');
        toast.error('Failed to place COD order');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!hydrated || orderPlacedRedirecting) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-64" />
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <Skeleton className="h-[460px] lg:col-span-7" />
          <Skeleton className="h-[420px] lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (!hasCartContent) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" />}
          title="Nothing in your cart to check out"
          description="Select components or a pre-built rig first, then return here to place your Cash on Delivery order."
          action={
            <Link href="/products">
              <Button>Explore Hardware</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Link
          href="/cart"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Cart
        </Link>
        <h1 className="font-display mt-2 text-2xl font-bold sm:text-3xl">
          Cash on Delivery Checkout
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Reserve your hardware today with zero online prepayment. Pay cash only
          when our courier delivers to your door.
        </p>
      </div>

      {/* Guest vs Signed-In Banner */}
      <Card className="mb-6 p-4">
        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[var(--status-ok)]" />
              <span>
                Checking out as{' '}
                <strong className="text-[var(--text-primary)]">
                  {user.name}
                </strong>{' '}
                ({user.email})
              </span>
            </div>
            <Badge tone="ok">Saved to My Account Orders</Badge>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <span className="font-semibold text-[var(--text-primary)]">
                Guest Express COD Checkout
              </span>{' '}
              <span className="text-[var(--text-secondary)]">
                — No account required. You will receive an instant tracking
                number & magic receipt link.
              </span>
            </div>
            <Link href="/login">
              <Button size="sm" variant="secondary">
                Have an account? Sign In
              </Button>
            </Link>
          </div>
        )}
      </Card>

      {driftNotice && (
        <div className="mb-6 rounded-2xl border border-[color-mix(in_srgb,var(--status-warn)_45%,transparent)] bg-[color-mix(in_srgb,var(--status-warn)_12%,transparent)] p-4">
          <div className="flex items-start gap-3">
            <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-warn)]" />
            <div>
              <p className="text-sm font-semibold text-[var(--status-warn)]">
                Live Quote Updated (Price-Drift Guard)
              </p>
              <p className="mt-1 text-xs text-[var(--text-primary)]">
                {driftNotice}
              </p>
            </div>
          </div>
        </div>
      )}

      {formError && (
        <div className="mb-6 rounded-2xl border border-[color-mix(in_srgb,var(--status-error)_45%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-error)]" />
            <div>
              <p className="text-sm font-semibold text-[var(--status-error)]">
                Unable to Complete Order
              </p>
              <p className="mt-1 text-xs text-[var(--text-primary)]">
                {formError}
              </p>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handlePlaceCodOrder}
        className="grid gap-8 lg:grid-cols-12"
      >
        {/* Left: Shipping & Phone Confirmation Form */}
        <div className="space-y-6 lg:col-span-7">
          <Card className="space-y-5 p-6">
            <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-4">
              <MapPin className="h-5 w-5 text-[var(--accent-primary)]" />
              <div>
                <h2 className="font-display text-lg font-bold">
                  Delivery & Phone Verification Details
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Our dispatch team calls your phone number to confirm before
                  shipping.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-1">
                <label className="mb-1.5 block text-xs font-semibold">
                  Recipient Full Name *
                </label>
                <Input
                  required
                  minLength={2}
                  maxLength={100}
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Alex Mercer"
                />
              </div>

              <div className="sm:col-span-1">
                <label className="mb-1.5 block text-xs font-semibold">
                  Active Phone Number (for COD Call) *
                </label>
                <Input
                  required
                  type="tel"
                  minLength={6}
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 234 5678"
                />
              </div>

              {!user && (
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold">
                    Email for Receipt Reference{' '}
                    <span className="font-normal text-[var(--text-secondary)]">
                      (Optional)
                    </span>
                  </label>
                  <Input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
              )}

              <div className="sm:col-span-1">
                <label className="mb-1.5 block text-xs font-semibold">
                  City / Governorate *
                </label>
                <Input
                  required
                  minLength={2}
                  maxLength={80}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Austin, TX"
                />
              </div>

              <div className="sm:col-span-1">
                <label className="mb-1.5 block text-xs font-semibold">
                  Postal / ZIP Code{' '}
                  <span className="font-normal text-[var(--text-secondary)]">
                    (Optional)
                  </span>
                </label>
                <Input
                  maxLength={20}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="78701"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold">
                  Street Address, Building & Apartment *
                </label>
                <Input
                  required
                  minLength={4}
                  maxLength={240}
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  placeholder="742 Evergreen Terrace, Apt 4B"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold">
                  Courier Delivery Notes{' '}
                  <span className="font-normal text-[var(--text-secondary)]">
                    (Optional)
                  </span>
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Gate code, preferred call hours, or landmark..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent-primary)_25%,transparent)]"
                />
              </div>
            </div>
          </Card>

          {/* Payment Method Explanation Card */}
          <Card className="p-6">
            <h2 className="font-display text-base font-bold">Payment Method</h2>
            <div className="mt-3 flex items-start gap-3.5 rounded-xl border-2 border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_8%,var(--bg-elevated))] p-4">
              <Banknote className="mt-0.5 h-6 w-6 shrink-0 text-[var(--accent-primary)]" />
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    Cash on Delivery (COD)
                  </p>
                  <Badge tone="amber">Selected</Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  1. Stock is atomically reserved for 48 hours as soon as you
                  submit.
                  <br />
                  2. Our specialist calls{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {phone || 'your phone'}
                  </span>{' '}
                  to confirm address & total.
                  <br />
                  3. Inspect your sealed hardware boxes and pay exact cash upon
                  delivery.
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Right: Authoritative Server Quote */}
        <div className="lg:col-span-5">
          <Card className="sticky top-24 space-y-4 p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="font-display text-lg font-bold">
                Live Verified Quote
              </h2>
              <button
                type="button"
                onClick={() => refetchQuote()}
                className="inline-flex cursor-pointer items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
            </div>

            {isQuoteLoading && !activeQuote ? (
              <div className="space-y-3 py-4">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : activeQuote ? (
              <>
                {activeQuote.issues.length > 0 && (
                  <div className="rounded-xl border border-[color-mix(in_srgb,var(--status-error)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] p-3 text-xs">
                    <p className="font-semibold text-[var(--status-error)]">
                      Stock / Availability Conflict:
                    </p>
                    <ul className="mt-1 list-inside list-disc space-y-0.5">
                      {activeQuote.issues.map((iss, idx) => (
                        <li key={idx}>{iss.message}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                  {activeQuote.bundles.map((b) => (
                    <div
                      key={b.bundleId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[var(--text-primary)]">
                          {b.name}
                        </p>
                        <p className="text-[var(--accent-secondary)]">
                          Bundle × {b.quantity} · Saves{' '}
                          {formatPrice(b.unitSavings * b.quantity)}
                        </p>
                      </div>
                      <span className="font-mono-spec shrink-0 font-semibold">
                        {formatPrice(b.lineTotal)}
                      </span>
                    </div>
                  ))}

                  {activeQuote.items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        {item.sourceLabel && (
                          <p className="truncate text-[10px] font-medium text-[var(--accent-secondary)]">
                            {item.sourceLabel}
                          </p>
                        )}
                        <p className="truncate font-medium text-[var(--text-primary)]">
                          {item.product.name}
                        </p>
                        <p className="text-[var(--text-secondary)]">
                          Qty {item.quantity} × {formatPrice(item.unitPrice)}
                        </p>
                      </div>
                      <span className="font-mono-spec shrink-0 font-semibold">
                        {formatPrice(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-y border-[var(--border-subtle)] py-3.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      Subtotal
                    </span>
                    <span className="font-mono-spec">
                      {formatPrice(activeQuote.pricing.subtotal)}
                    </span>
                  </div>
                  {activeQuote.pricing.discountAmount > 0 && (
                    <div className="flex justify-between text-[var(--status-ok)]">
                      <span>Bundle Discount</span>
                      <span className="font-mono-spec font-semibold">
                        -{formatPrice(activeQuote.pricing.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      Courier Shipping
                    </span>
                    <span className="font-mono-spec">
                      {activeQuote.pricing.shippingFee === 0 ? (
                        <span className="font-semibold text-[var(--status-ok)]">
                          FREE
                        </span>
                      ) : (
                        formatPrice(activeQuote.pricing.shippingFee)
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-base font-semibold">
                    Cash Due on Delivery
                  </span>
                  <span className="font-mono-spec text-2xl font-bold text-[var(--accent-primary)]">
                    {formatPrice(activeQuote.pricing.totalAmount)}
                  </span>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={isSubmitting || !activeQuote.isValidForCheckout}
                >
                  {isSubmitting ? (
                    'Reserving Stock & Placing Order...'
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Place Cash on Delivery Order
                    </>
                  )}
                </Button>

                <div className="space-y-1.5 pt-1 text-[11px] text-[var(--text-secondary)]">
                  <p className="flex items-center gap-1.5">
                    <PhoneCall className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                    Unconfirmed orders automatically release stock after 48h.
                  </p>
                  <p className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                    Max 2 active pending COD orders per phone number.
                  </p>
                </div>
              </>
            ) : (
              <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                Could not fetch quote. Please check your connection and retry.
              </p>
            )}
          </Card>
        </div>
      </form>
    </div>
  );
}
