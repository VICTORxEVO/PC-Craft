'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Cpu,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldAlert,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { useAuth } from '@/components/providers/AppProviders';
import { Badge, Button, Card, Skeleton } from '@/components/ui/primitives';
import { cn } from '@/lib/format';

const ADMIN_NAV = [
  {
    href: '/admin',
    label: 'Overview & KPIs',
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: '/admin/products',
    label: 'Hardware & Stock',
    icon: Package,
    exact: false,
  },
  {
    href: '/admin/bundles',
    label: 'Bundles Composer',
    icon: Layers,
    exact: false,
  },
  {
    href: '/admin/merchants',
    label: 'Moroccan Stores',
    icon: Store,
    exact: false,
  },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, isAdmin, logout } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <Skeleton className="h-14 w-full" />
          <div className="grid gap-6 lg:grid-cols-12">
            <Skeleton className="h-96 lg:col-span-3" />
            <Skeleton className="h-96 lg:col-span-9" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-primary)] px-4">
        <Card className="max-w-md space-y-4 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--status-error)_14%,transparent)] text-[var(--status-error)]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold">
            Administrator Access Required
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Your account ({user.email}) has the <strong>{user.role}</strong>{' '}
            role. Sign in with an administrator account to manage inventory and
            Cash on Delivery orders.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link href="/">
              <Button variant="secondary">Return to Storefront</Button>
            </Link>
            <Link href="/account">
              <Button>My Account</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const isActive = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
              isActive
                ? 'bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]'
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-primary)]">
      {/* Top Admin Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] lg:hidden"
              aria-label="Toggle admin menu"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>

            <Link href="/admin" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white shadow-sm">
                <Cpu className="h-5 w-5" />
              </span>
              <div className="leading-tight">
                <span className="font-display block text-sm font-bold tracking-tight sm:text-base">
                  I Build It
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--accent-secondary)]">
                  <ShieldCheck className="h-3 w-3" />
                  Admin Control
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <Link href="/">
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Storefront</span>
              </Button>
            </Link>
            <ThemeToggle />
            <div className="hidden items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 sm:flex">
              <Badge tone="accent">ADMIN</Badge>
              <span className="max-w-32 truncate text-xs font-medium">
                {user.name}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await logout();
                router.replace('/login');
              }}
              className="text-[var(--status-error)] hover:text-[var(--status-error)]"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Mobile Admin Drawer */}
        {mobileNavOpen && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 lg:hidden">
            {renderNavLinks(() => setMobileNavOpen(false))}
          </div>
        )}
      </header>

      {/* Main Grid */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <aside className="hidden w-60 shrink-0 lg:block">
          <Card className="sticky top-24 space-y-5 p-4">
            <div>
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Operations
              </p>
              {renderNavLinks()}
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-4">
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Quick Actions
              </p>
              <Link href="/admin/products/new" className="block">
                <Button size="sm" className="w-full">
                  + Add Hardware Part
                </Button>
              </Link>
            </div>
          </Card>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
