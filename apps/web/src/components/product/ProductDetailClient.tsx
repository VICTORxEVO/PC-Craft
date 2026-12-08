'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Heart,
  MapPin,
  ShieldCheck,
  Star,
  Store,
  Trash2,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORY_METADATA, CreateReviewInputSchema } from '@ibuildit/shared';
import { useAuth } from '@/components/providers/AppProviders';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { useWishlist } from '@/hooks/useWishlist';
import { ApiError, apiFetch } from '@/lib/api-client';
import {
  formatDate,
  formatPrice,
  formatSpecLabel,
  formatSpecValue,
  getStockStatusMeta,
} from '@/lib/format';
import type { ProductDetailResponse, ProductReviewDto } from '@/lib/types';
import { useBuilderStore } from '@/stores/useBuilderStore';

export function ProductDetailClient({ slug }: { slug: string }) {
  const queryClient = useQueryClient();
  const { user, isAdmin } = useAuth();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');

  const setPart = useBuilderStore((s) => s.setPart);

  const { data, isLoading, isError } = useQuery<ProductDetailResponse>({
    queryKey: ['product', slug],
    queryFn: () => apiFetch<ProductDetailResponse>(`/products/${slug}`),
  });

  const submitReviewMutation = useMutation({
    mutationFn: async (productId: string) => {
      const parsed = CreateReviewInputSchema.safeParse({
        rating: reviewRating,
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
      });
      if (!parsed.success) {
        throw new Error(
          parsed.error.issues[0]?.message ?? 'Please fill out your review.'
        );
      }
      return apiFetch<{
        review: ProductReviewDto;
        productStats: { averageRating: number; reviewCount: number };
      }>(`/products/${encodeURIComponent(productId)}/reviews`, {
        method: 'POST',
        body: parsed.data,
      });
    },
    onSuccess: (res) => {
      setReviewTitle('');
      setReviewComment('');
      queryClient.invalidateQueries({ queryKey: ['product', slug] });
      toast.success(
        res.review.isVerifiedPurchase
          ? 'Verified Buyer review published!'
          : 'Review published!'
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Failed to submit review'
      );
    },
  });

  const deleteReviewMutation = useMutation({
    mutationFn: (reviewId: string) =>
      apiFetch(`/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product', slug] });
      toast.success('Review deleted');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to delete review'
      );
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-3xl" />
          <div className="space-y-4">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-12 w-3/4" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Component not found"
          description="This hardware part may have been archived or the link is outdated."
          action={
            <Link href="/products">
              <Button>Back to Catalog</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const { product, reviews } = data;
  const catMeta = CATEGORY_METADATA[product.category];
  const offers = product.offers ?? [];
  const bestOffer = product.bestOffer ?? offers[0] ?? null;
  const bestPrice = product.lowestPriceMad ?? product.effectivePrice;
  const highestPrice = product.highestPriceMad ?? bestPrice;
  const maxSavingsMad = Math.max(0, highestPrice - bestPrice);
  const inStockStoresCount = product.inStockOffersCount ?? product.stock;
  const images =
    product.images.length > 0
      ? product.images
      : [
          {
            id: 'placeholder',
            url: 'https://placehold.co/800x600/28211d/f5efe6?text=Hardware',
            altText: product.name,
          },
        ];
  const activeImage = images[selectedImageIdx] ?? images[0]!;
  const outOfStock = inStockStoresCount <= 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumbs */}
      <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
        <Link href="/" className="hover:text-[var(--accent-primary)]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/products" className="hover:text-[var(--accent-primary)]">
          Hardware
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link
          href={`/products?category=${product.category}`}
          className="hover:text-[var(--accent-primary)]"
        >
          {catMeta.label}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-[var(--text-primary)]">{product.name}</span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid gap-10 lg:grid-cols-2">
        {/* Gallery */}
        <div className="space-y-3">
          <div className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
            <img
              src={activeImage.url}
              alt={activeImage.altText ?? product.name}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 ${
                    idx === selectedImageIdx
                      ? 'border-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.altText ?? product.name}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase Details */}
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="amber">{catMeta.label}</Badge>
            <Badge tone="default">{product.brand}</Badge>
            <span className="font-mono-spec text-xs text-[var(--text-secondary)]">
              SKU: {product.sku}
            </span>
          </div>

          <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">
            {product.name}
          </h1>

          {product.reviewCount > 0 && (
            <div className="mt-2.5 flex items-center gap-2 text-sm">
              <span className="font-mono-spec inline-flex items-center gap-1 font-semibold text-[var(--accent-secondary)]">
                <Star className="h-4 w-4 fill-current" />
                {product.averageRating.toFixed(1)}
              </span>
              <span className="text-[var(--text-secondary)]">
                ({product.reviewCount} review{product.reviewCount === 1 ? '' : 's'})
              </span>
            </div>
          )}

          <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
            {product.description}
          </p>

          {/* Best Moroccan Offer & Actions Card */}
          <Card className="mt-6 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  {bestOffer
                    ? `Lowest Moroccan Price · ${bestOffer.merchant.name}`
                    : 'Reference Price'}
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-3">
                  <span className="font-mono-spec text-3xl font-bold text-[var(--accent-primary)]">
                    {formatPrice(bestPrice)}
                  </span>
                  {maxSavingsMad > 0 && (
                    <Badge tone="ok" className="font-mono-spec">
                      Save up to {formatPrice(maxSavingsMad)} across stores
                    </Badge>
                  )}
                </div>
              </div>

              {outOfStock ? (
                <Badge tone="error">Out of Stock Across Stores</Badge>
              ) : (
                <Badge tone="ok" className="font-mono-spec">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  In stock at {inStockStoresCount}{' '}
                  {inStockStoresCount === 1 ? 'store' : 'stores'}
                </Badge>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {bestOffer ? (
                <a
                  href={bestOffer.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1"
                >
                  <Button size="lg" className="w-full">
                    Buy at {bestOffer.merchant.name}
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </a>
              ) : (
                <Button size="lg" disabled className="flex-1">
                  No Active Store Links Yet
                </Button>
              )}

              <Button
                size="lg"
                variant="secondary"
                onClick={() => {
                  setPart(product);
                  toast.success(`Placed ${product.name} in PC Builder`, {
                    description: `Assigned to ${catMeta.shortLabel} slot`,
                  });
                }}
              >
                <Wrench className="h-4 w-4 text-[var(--accent-primary)]" />
                + PC Builder
              </Button>

              <Button
                size="lg"
                variant="outline"
                onClick={() => toggleWishlist(product)}
                aria-label={
                  isWishlisted(product.id)
                    ? 'Remove from wishlist'
                    : 'Save to wishlist'
                }
                className={
                  isWishlisted(product.id)
                    ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]'
                    : ''
                }
              >
                <Heart
                  className={`h-4 w-4 ${isWishlisted(product.id) ? 'fill-current' : ''}`}
                />
              </Button>
            </div>

            <div className="mt-4 grid gap-2 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)] sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Store className="h-4 w-4 text-[var(--accent-secondary)]" />
                Comparing {offers.length} Moroccan PC retailers
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--status-ok)]" />
                Verified specs in PC Builder Engine
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Moroccan Store Price & Stock Comparison Table */}
      <section id="compare-stores" className="mt-14 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-secondary)]">
              Live Moroccan Retailers
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold">
              Compare Prices &amp; Stock in Morocco ({offers.length})
            </h2>
          </div>
          {offers.length > 1 && (
            <span className="text-xs text-[var(--text-secondary)]">
              Sorted by availability &amp; lowest price in MAD
            </span>
          )}
        </div>

        {offers.length === 0 ? (
          <Card className="mt-4 p-8 text-center text-sm text-[var(--text-secondary)]">
            No Moroccan retailer links have been added for this component yet.
          </Card>
        ) : (
          <Card className="mt-4 overflow-hidden">
            <div className="divide-y divide-[var(--border-subtle)]">
              {offers.map((offer, idx) => {
                const stockMeta = getStockStatusMeta(offer.stockStatus);
                const isBestInStock =
                  idx === 0 &&
                  (offer.stockStatus === 'IN_STOCK' ||
                    offer.stockStatus === 'LOW_STOCK');

                return (
                  <div
                    key={offer.id}
                    className={`flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 ${
                      isBestInStock
                        ? 'bg-[color-mix(in_srgb,var(--status-ok)_6%,transparent)]'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <img
                        src={
                          offer.merchant.logoUrl ??
                          'https://placehold.co/80x80/28211d/f5efe6?text=Store'
                        }
                        alt={offer.merchant.name}
                        className="h-12 w-12 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-bold">
                            {offer.merchant.name}
                          </span>
                          {isBestInStock && (
                            <Badge tone="ok" className="text-[10px]">
                              Best Price
                            </Badge>
                          )}
                          <Badge tone={stockMeta.tone} className="text-[10px]">
                            {stockMeta.label}
                          </Badge>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--text-secondary)]">
                          {offer.merchant.city && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {offer.merchant.city}
                            </span>
                          )}
                          {offer.merchant.deliveryNotes && (
                            <span>{offer.merchant.deliveryNotes}</span>
                          )}
                          {offer.lastScrapedAt && (
                            <span className="inline-flex items-center gap-1 text-[11px]">
                              <Clock className="h-3 w-3" />
                              Checked {formatDate(offer.lastScrapedAt)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <p className="font-mono-spec text-xl font-bold text-[var(--text-primary)]">
                          {offer.priceMad !== null ? (
                            formatPrice(offer.priceMad)
                          ) : (
                            <span className="text-sm text-[var(--text-secondary)]">
                              N/A
                            </span>
                          )}
                        </p>
                        {offer.priceMad !== null &&
                          offer.originalPriceMad != null &&
                          offer.originalPriceMad > offer.priceMad && (
                            <p className="font-mono-spec text-xs text-[var(--text-secondary)] line-through">
                              {formatPrice(offer.originalPriceMad)}
                            </p>
                          )}
                      </div>

                      <a
                        href={offer.productUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button
                          variant={isBestInStock ? 'primary' : 'secondary'}
                          size="sm"
                        >
                          Visit Store
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </section>

      {/* Technical Specifications Table */}
      <section className="mt-14">
        <h2 className="text-xl font-bold">Technical Specifications</h2>
        <Card className="mt-4 overflow-hidden">
          <div className="grid divide-y divide-[var(--border-subtle)] sm:grid-cols-2 sm:divide-y-0">
            {Object.entries(product.specs).map(([key, value], idx) => (
              <div
                key={key}
                className={`flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-3.5 text-sm ${
                  idx % 2 === 0 ? 'sm:border-r' : ''
                }`}
              >
                <span className="text-[var(--text-secondary)]">
                  {formatSpecLabel(key)}
                </span>
                <span className="font-mono-spec text-right font-medium text-[var(--text-primary)]">
                  {formatSpecValue(key, value)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* Customer Reviews */}
      <section className="mt-14 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">Builder Reviews</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Customers with a delivered Cash on Delivery order for this part
              automatically earn a Verified Buyer badge.
            </p>
          </div>
          <Badge tone="default" className="font-mono-spec">
            {product.reviewCount} total
          </Badge>
        </div>

        {/* Review Composer */}
        <Card className="p-5 sm:p-6">
          {user ? (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                submitReviewMutation.mutate(product.id);
              }}
              className="space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">
                  Write or Update Your Review as {user.name}
                </h3>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="cursor-pointer p-1 text-[var(--accent-secondary)] transition-transform hover:scale-110"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= reviewRating ? 'fill-current' : 'opacity-30'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="font-mono-spec ml-1.5 text-xs font-semibold">
                    {reviewRating}/5
                  </span>
                </div>
              </div>

              <div className="grid gap-3">
                <Input
                  required
                  minLength={2}
                  maxLength={120}
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Headline (e.g., Runs ice-cool at 1440p Ultra)"
                />
                <textarea
                  required
                  minLength={10}
                  maxLength={2500}
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share thermals, acoustics, build fitment, or performance notes (at least 10 characters)..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent-primary)_25%,transparent)]"
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={submitReviewMutation.isPending}
                >
                  {submitReviewMutation.isPending
                    ? 'Publishing...'
                    : 'Publish Review'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-[var(--text-secondary)]">
                Have experience building with the{' '}
                <strong className="text-[var(--text-primary)]">
                  {product.name}
                </strong>
                ? Sign in to post a review.
              </p>
              <Link href="/login">
                <Button size="sm" variant="secondary">
                  Sign In to Review
                </Button>
              </Link>
            </div>
          )}
        </Card>

        {reviews.length === 0 ? (
          <Card className="p-8 text-center text-sm text-[var(--text-secondary)]">
            No reviews yet for this component. Be the first builder to share
            your notes!
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((rev) => {
              const canDelete =
                Boolean(user) && (user!.id === rev.user.id || isAdmin);
              return (
                <Card key={rev.id} className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">
                        {rev.user.name}
                      </span>
                      {rev.isVerifiedPurchase && (
                        <Badge tone="ok" className="text-[10px]">
                          Verified Buyer
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--text-secondary)]">
                        {formatDate(rev.createdAt)}
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteReviewMutation.mutate(rev.id)}
                          disabled={deleteReviewMutation.isPending}
                          className="cursor-pointer rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--status-error)]"
                          title="Delete review"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-0.5 text-[var(--accent-secondary)]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < rev.rating ? 'fill-current' : 'opacity-30'
                        }`}
                      />
                    ))}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold">{rev.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {rev.comment}
                  </p>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
