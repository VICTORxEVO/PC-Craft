'use client';

import {
  CheckCircle2,
  Clock,
  PackageCheck,
  PhoneCall,
  Truck,
  XCircle,
} from 'lucide-react';
import type { OrderStatus } from '@ibuildit/shared';
import { Badge, type BadgeProps } from '@/components/ui/primitives';
import { cn, formatDate } from '@/lib/format';
import type { OrderDto } from '@/lib/types';

const COD_STEPS: Array<{
  status: Exclude<OrderStatus, 'CANCELLED'>;
  label: string;
  description: string;
  icon: typeof Clock;
}> = [
  {
    status: 'PENDING',
    label: 'Order Placed',
    description: 'Stock reserved while awaiting phone verification',
    icon: Clock,
  },
  {
    status: 'CONFIRMED',
    label: 'Phone Confirmed',
    description: 'Verified by our specialist via phone call',
    icon: PhoneCall,
  },
  {
    status: 'PACKING',
    label: 'Bench Prep & Packing',
    description: 'Hardware inspected and anti-static packed',
    icon: PackageCheck,
  },
  {
    status: 'SHIPPED',
    label: 'Out for Delivery',
    description: 'Courier dispatched to your address',
    icon: Truck,
  },
  {
    status: 'DELIVERED',
    label: 'Delivered (Paid COD)',
    description: 'Handed over & paid Cash on Delivery',
    icon: CheckCircle2,
  },
];

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const config: Record<
    OrderStatus,
    { label: string; tone: NonNullable<BadgeProps['tone']> }
  > = {
    PENDING: { label: 'Pending Phone Confirm', tone: 'amber' },
    CONFIRMED: { label: 'Confirmed', tone: 'accent' },
    PACKING: { label: 'Packing', tone: 'accent' },
    SHIPPED: { label: 'Out for Delivery', tone: 'warn' },
    DELIVERED: { label: 'Delivered · Paid COD', tone: 'ok' },
    CANCELLED: { label: 'Cancelled', tone: 'error' },
  };

  const entry = config[status];
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}

export function OrderStatusTimeline({ order }: { order: OrderDto }) {
  if (order.status === 'CANCELLED') {
    return (
      <div className="rounded-2xl border border-[color-mix(in_srgb,var(--status-error)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] p-5">
        <div className="flex items-start gap-3">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-error)]" />
          <div>
            <p className="text-sm font-semibold text-[var(--status-error)]">
              Order Cancelled & Reserved Stock Released
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {order.cancelledAt
                ? `Cancelled on ${formatDate(order.cancelledAt)}.`
                : 'This Cash on Delivery order has been cancelled.'}{' '}
              {order.adminNotes ? `Note: ${order.adminNotes}` : ''}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const activeIndex = COD_STEPS.findIndex((s) => s.status === order.status);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-5">
        {COD_STEPS.map((step, idx) => {
          const Icon = step.icon;
          const isCompleted = idx < activeIndex || order.status === 'DELIVERED';
          const isCurrent =
            idx === activeIndex && order.status !== 'DELIVERED';

          let timestampLabel: string | null = null;
          if (step.status === 'PENDING') {
            timestampLabel = formatDate(order.createdAt);
          } else if (step.status === 'CONFIRMED' && order.confirmedAt) {
            timestampLabel = formatDate(order.confirmedAt);
          } else if (step.status === 'SHIPPED' && order.shippedAt) {
            timestampLabel = formatDate(order.shippedAt);
          } else if (step.status === 'DELIVERED' && order.deliveredAt) {
            timestampLabel = formatDate(order.deliveredAt);
          }

          return (
            <div
              key={step.status}
              className={cn(
                'relative rounded-xl border p-3.5 transition-colors',
                isCurrent
                  ? 'border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_10%,var(--bg-surface))]'
                  : isCompleted
                    ? 'border-[color-mix(in_srgb,var(--status-ok)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-ok)_8%,var(--bg-surface))]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] opacity-65'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-lg',
                    isCurrent
                      ? 'bg-[var(--accent-primary)] text-white'
                      : isCompleted
                        ? 'bg-[var(--status-ok)] text-white'
                        : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="font-mono-spec text-[11px] font-semibold text-[var(--text-secondary)]">
                  0{idx + 1}
                </span>
              </div>

              <p className="mt-2.5 text-xs font-semibold text-[var(--text-primary)]">
                {step.label}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {step.description}
              </p>
              {timestampLabel && (
                <p className="font-mono-spec mt-2 text-[10px] text-[var(--accent-secondary)]">
                  {timestampLabel}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
