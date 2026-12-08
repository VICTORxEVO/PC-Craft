import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from 'react';
import {
  Box,
  CircuitBoard,
  Cpu,
  Fan,
  HardDrive,
  MemoryStick,
  MonitorPlay,
  Zap,
} from 'lucide-react';
import type { HardwareCategory } from '@ibuildit/shared';
import { cn } from '@/lib/format';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] shadow-sm',
    secondary:
      'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-muted)]',
    outline:
      'bg-transparent text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-surface)]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]',
    danger:
      'bg-[var(--status-error)] text-white hover:opacity-90',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
    md: 'h-10 px-4 text-sm rounded-xl gap-2',
    lg: 'h-12 px-6 text-base rounded-xl gap-2',
  };

  return (
    <button
      type={type}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center font-medium transition-all disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: 'default' | 'accent' | 'amber' | 'ok' | 'warn' | 'error';
}

export function Badge({
  className,
  tone = 'default',
  ...props
}: BadgeProps) {
  const tones: Record<NonNullable<BadgeProps['tone']>, string> = {
    default:
      'bg-[var(--bg-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
    accent:
      'bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)] border-[color-mix(in_srgb,var(--accent-primary)_32%,transparent)]',
    amber:
      'bg-[color-mix(in_srgb,var(--accent-secondary)_16%,transparent)] text-[var(--accent-secondary)] border-[color-mix(in_srgb,var(--accent-secondary)_35%,transparent)]',
    ok: 'bg-[color-mix(in_srgb,var(--status-ok)_15%,transparent)] text-[var(--status-ok)] border-[color-mix(in_srgb,var(--status-ok)_35%,transparent)]',
    warn: 'bg-[color-mix(in_srgb,var(--status-warn)_15%,transparent)] text-[var(--status-warn)] border-[color-mix(in_srgb,var(--status-warn)_35%,transparent)]',
    error:
      'bg-[color-mix(in_srgb,var(--status-error)_15%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_35%,transparent)]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className
      )}
      {...props}
    />
  );
}

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]',
        className
      )}
      {...props}
    />
  );
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent-primary)_25%,transparent)]',
        className
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-xl bg-[var(--bg-muted)]',
        className
      )}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)]/60 px-6 py-14 text-center">
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-muted)] text-[var(--accent-primary)]">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-[var(--text-primary)]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function CategoryIcon({
  category,
  className = 'h-4 w-4',
}: {
  category: HardwareCategory;
  className?: string;
}) {
  switch (category) {
    case 'CPU':
      return <Cpu className={className} />;
    case 'CPU_COOLER':
      return <Fan className={className} />;
    case 'MOTHERBOARD':
      return <CircuitBoard className={className} />;
    case 'RAM':
      return <MemoryStick className={className} />;
    case 'STORAGE':
      return <HardDrive className={className} />;
    case 'GPU':
      return <MonitorPlay className={className} />;
    case 'CASE':
      return <Box className={className} />;
    case 'PSU':
      return <Zap className={className} />;
  }
}
