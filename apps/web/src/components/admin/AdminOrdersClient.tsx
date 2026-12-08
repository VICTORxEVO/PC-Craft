'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  MapPin,
  Package,
  PackageCheck,
  PhoneCall,
  RefreshCw,
  Save,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import type { OrderStatus } from '@ibuildit/shared';
import { OrderStatusBadge } from '@/components/orders/OrderStatusTimeline';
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
import { formatDate, formatPrice } from '@/lib/format';
import type { AdminOrderListResponse, OrderDto } from '@/lib/types';

const STATUS_TABS: Array<{ value: OrderStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All Orders' },
  { value: 'PENDING', label: 'Pending Call' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PACKING', label: 'Packing' },
  { value: 'SHIPPED', label: 'Out for Delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

function getNextStepAction(status: OrderStatus): {
  nextStatus: OrderStatus;
  label: string;
  icon: typeof PhoneCall;
} | null {
  switch (status) {
    case 'PENDING':
      return {
        nextStatus: 'CONFIRMED',
        label: 'Confirm by Phone',
        icon: PhoneCall,
      };
    case 'CONFIRMED':
      return {
        nextStatus: 'PACKING',
        label: 'Start Bench Packing',
        icon: PackageCheck,
      };
    case 'PACKING':
      return {
        nextStatus: 'SHIPPED',
        label: 'Dispatch Courier',
        icon: Truck,
      };
    case 'SHIPPED':
      return {
        nextStatus: 'DELIVERED',
        label: 'Mark Delivered (Cash Paid)',
        icon: CheckCircle2,
      };
    default:
      return null;
  }
}

export function AdminOrdersClient() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const initialStatus =
    (searchParams.get('status') as OrderStatus | null) ?? 'ALL';
  const initialQuery = searchParams.get('q') ?? '';

  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>(
    STATUS_TABS.some((t) => t.value === initialStatus) ? initialStatus : 'ALL'
  );
  const [search, setSearch] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [notesByOrderId, setNotesByOrderId] = useState<Record<string, string>>(
    {}
  );

  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', '15');
  if (statusFilter !== 'ALL') params.set('status', statusFilter);
  if (search.trim()) params.set('q', search.trim());

  const { data, isLoading, isFetching, refetch } =
    useQuery<AdminOrderListResponse>({
      queryKey: ['admin', 'orders', statusFilter, search.trim(), page],
      queryFn: () =>
        apiFetch<AdminOrderListResponse>(
          `/admin/orders?${params.toString()}`
        ),
    });

  const updateStatusMutation = useMutation({
    mutationFn: ({
      orderId,
      status,
      adminNotes,
    }: {
      orderId: string;
      status: OrderStatus;
      adminNotes?: string;
    }) =>
      apiFetch<{ order: OrderDto }>(
        `/admin/orders/${encodeURIComponent(orderId)}/status`,
        {
          method: 'PATCH',
          body: {
            status,
            ...(adminNotes !== undefined ? { adminNotes } : {}),
          },
        }
      ),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      toast.success(
        `Order ${res.order.orderNumber} updated to ${res.order.status}`
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to update order status'
      );
    },
  });

  const expireSweepMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ expiredCount?: number; processed?: number }>(
        '/admin/orders/expire-overdue',
        { method: 'POST' }
      ),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      const count = res.expiredCount ?? res.processed ?? 0;
      toast.success(
        count > 0
          ? `Auto-cancelled ${count} overdue unconfirmed order${count === 1 ? '' : 's'} and restored stock.`
          : 'No overdue (>48h) pending orders found.'
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to run expiry sweep'
      );
    },
  });

  const orders = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-secondary)]">
            Cash on Delivery Dispatch
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">
            COD Order Fulfillment Queue
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => expireSweepMutation.mutate()}
            disabled={expireSweepMutation.isPending}
          >
            <Clock className="h-3.5 w-3.5" />
            {expireSweepMutation.isPending
              ? 'Checking...'
              : 'Expire >48h Pending'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab.value
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search order #, phone number, customer name, or city..."
              className="pl-9"
            />
          </div>
          {pagination && (
            <span className="text-xs text-[var(--text-secondary)]">
              Showing {orders.length} of {pagination.total} orders
            </span>
          )}
        </div>
      </Card>

      {/* Orders List */}
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-6 w-6" />}
          title="No COD orders match this filter"
          description="Try switching to All Orders or clearing your search query."
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isExpanded =
              expandedOrderId === order.id || orders.length === 1;
            const nextAction = getNextStepAction(order.status);
            const NextIcon = nextAction?.icon;
            const currentNotes =
              notesByOrderId[order.id] ?? order.adminNotes ?? '';
            const isTerminal =
              order.status === 'DELIVERED' || order.status === 'CANCELLED';

            return (
              <Card key={order.id} className="overflow-hidden">
                {/* Summary Row */}
                <div className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-spec text-base font-bold text-[var(--accent-primary)]">
                          {order.orderNumber}
                        </span>
                        <OrderStatusBadge status={order.status} />
                        <Badge tone={order.isGuestOrder ? 'default' : 'ok'}>
                          {order.isGuestOrder ? 'Guest COD' : 'Registered'}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {order.recipientName}
                        </span>
                        <span className="font-mono-spec inline-flex items-center gap-1 text-[var(--text-primary)]">
                          <PhoneCall className="h-3 w-3 text-[var(--accent-secondary)]" />
                          {order.phone}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {order.city}
                        </span>
                        <span>Placed {formatDate(order.createdAt)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-right">
                        <p className="font-mono-spec text-lg font-bold">
                          {formatPrice(order.totalAmount)}
                        </p>
                        <p className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                          <Banknote className="h-3 w-3 text-[var(--accent-secondary)]" />
                          {order.items.length} line item
                          {order.items.length === 1 ? '' : 's'}
                        </p>
                      </div>

                      {nextAction && NextIcon && (
                        <Button
                          size="sm"
                          disabled={updateStatusMutation.isPending}
                          onClick={() =>
                            updateStatusMutation.mutate({
                              orderId: order.id,
                              status: nextAction.nextStatus,
                              adminNotes: currentNotes,
                            })
                          }
                        >
                          <NextIcon className="h-3.5 w-3.5" />
                          {nextAction.label}
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setExpandedOrderId((prev) =>
                            prev === order.id ? null : order.id
                          )
                        }
                      >
                        {isExpanded ? (
                          <>
                            Hide
                            <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            Pick-List
                            <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Expanded Fulfillment Details & Pick-List */}
                {isExpanded && (
                  <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-5">
                    <div className="grid gap-6 lg:grid-cols-12">
                      {/* Left: Pick-List */}
                      <div className="space-y-3 lg:col-span-7">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                          <Package className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                          Warehouse Pick-List
                        </div>

                        <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
                          {order.items.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-3 py-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {item.category && (
                                    <CategoryIcon
                                      category={item.category}
                                      className="h-3.5 w-3.5 text-[var(--accent-primary)]"
                                    />
                                  )}
                                  <span className="font-semibold text-[var(--text-primary)]">
                                    {item.productName}
                                  </span>
                                  {item.sourceLabel && (
                                    <Badge
                                      tone="amber"
                                      className="text-[10px]"
                                    >
                                      {item.sourceLabel}
                                    </Badge>
                                  )}
                                </div>
                                <p className="font-mono-spec mt-0.5 text-[11px] text-[var(--text-secondary)]">
                                  SKU: {item.productSku} · Qty {item.quantity} ×{' '}
                                  {formatPrice(item.unitPrice)}
                                </p>
                              </div>
                              <span className="font-mono-spec shrink-0 font-bold">
                                {formatPrice(item.lineTotal)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap justify-between gap-2 text-xs text-[var(--text-secondary)]">
                          <span>
                            Address: {order.streetAddress}, {order.city}
                            {order.postalCode ? ` ${order.postalCode}` : ''}
                          </span>
                          {order.deliveryNotes && (
                            <span className="text-[var(--text-primary)]">
                              Customer note: &ldquo;{order.deliveryNotes}&rdquo;
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right: Admin Notes & Status Controls */}
                      <div className="space-y-3 lg:col-span-5">
                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                          Internal Admin / Courier Notes
                        </label>
                        <textarea
                          rows={3}
                          maxLength={500}
                          value={currentNotes}
                          onChange={(e) =>
                            setNotesByOrderId((prev) => ({
                              ...prev,
                              [order.id]: e.target.value,
                            }))
                          }
                          placeholder="e.g., Called customer at 2:15 PM, confirmed cash payment & 5 PM delivery window..."
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        />

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={updateStatusMutation.isPending}
                            onClick={() =>
                              updateStatusMutation.mutate({
                                orderId: order.id,
                                status: order.status,
                                adminNotes: currentNotes,
                              })
                            }
                          >
                            <Save className="h-3.5 w-3.5" />
                            Save Notes
                          </Button>

                          {!isTerminal && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={updateStatusMutation.isPending}
                              onClick={() =>
                                updateStatusMutation.mutate({
                                  orderId: order.id,
                                  status: 'CANCELLED',
                                  adminNotes:
                                    currentNotes || 'Cancelled by admin',
                                })
                              }
                              className="border-[color-mix(in_srgb,var(--status-error)_45%,transparent)] text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)]"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel & Restore Stock
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs">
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
        </div>
      )}
    </div>
  );
}
