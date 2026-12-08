'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Heart,
  LogOut,
  Package,
  ShieldCheck,
  User,
  Wrench,
} from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { Navbar } from '@/components/layout/Navbar';
import { useAuth } from '@/components/providers/AppProviders';
import { Badge, Card, Skeleton } from '@/components/ui/primitives';
import { cn } from '@/lib/format';

const NAV_ITEMS = [
  {
    href: '/account',
    label: 'Profile & Sessions',
    icon: User,
  },
  {
    href: '/account/builds',
    label: 'My Saved Builds',
    icon: Wrench,
  },
  {
    href: '/account/wishlist',
    label: 'My Wishlist',
    icon: Heart,
  },
];

export default function AccountLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, isAdmin, logout } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {isLoading || !user ? (
            <div className="grid gap-8 lg:grid-cols-12">
              <Skeleton className="h-72 lg:col-span-3" />
              <Skeleton className="h-96 lg:col-span-9" />
            </div>
          ) : (
            <div className="grid gap-8 lg:grid-cols-12">
              {/* Left Sidebar */}
              <aside className="lg:col-span-3">
                <Card className="sticky top-24 p-4">
                  <div className="border-b border-[var(--border-subtle)] px-2 pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-display text-base font-bold">
                        {user.name}
                      </p>
                      <Badge tone={isAdmin ? 'accent' : 'default'}>
                        {user.role}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                      {user.email}
                    </p>
                  </div>

                  <nav className="mt-3 space-y-1">
                    {NAV_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        item.href === '/account'
                          ? pathname === '/account'
                          : pathname.startsWith(item.href);

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={cn(
                            'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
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

                    {isAdmin && (
                      <Link
                        href="/admin"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--accent-secondary)] hover:bg-[var(--bg-muted)]"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Admin Dashboard
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        await logout();
                        router.replace('/login');
                      }}
                      className="mt-2 flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--status-error)] hover:bg-[var(--bg-muted)]"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </nav>
                </Card>
              </aside>

              {/* Main Content */}
              <div className="lg:col-span-9">{children}</div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
