'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  Cpu,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { BUILDER_SLOTS } from '@ibuildit/shared';
import { useAuth } from '@/components/providers/AppProviders';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Button, CategoryIcon, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api-client';
import { formatPrice, formatWattage } from '@/lib/format';
import type { ProductListResponse } from '@/lib/types';
import { getBuilderSummary, useBuilderStore } from '@/stores/useBuilderStore';

export function Navbar() {
  const router = useRouter();
  const { user, isAdmin, logout } = useAuth();

  const builderState = useBuilderStore();
  const [hydrated, setHydrated] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMegaOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const builderSummary = hydrated ? getBuilderSummary(builderState) : null;

  const { data: searchResults, isFetching: isSearching } =
    useQuery<ProductListResponse>({
      queryKey: ['quick-search', searchQuery],
      queryFn: () =>
        apiFetch<ProductListResponse>(
          `/products?q=${encodeURIComponent(searchQuery.trim())}&limit=6`
        ),
      enabled: searchOpen && searchQuery.trim().length >= 2,
    });

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand + Primary Nav */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white shadow-sm">
                <Cpu className="h-5 w-5" />
              </span>
              <div className="leading-tight">
                <span className="font-display block text-base font-bold tracking-tight">
                  I Build It
                </span>
                <span className="block text-[10px] font-medium uppercase tracking-widest text-[var(--accent-secondary)]">
                  Morocco PC Compare
                </span>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              {/* Mega Menu Trigger */}
              <div
                className="relative"
                onMouseEnter={() => setMegaOpen(true)}
                onMouseLeave={() => setMegaOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setMegaOpen((prev) => !prev)}
                  className="flex cursor-pointer items-center gap-1 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                >
                  Hardware
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>

                {megaOpen && (
                  <div className="absolute left-0 top-full pt-2">
                    <div className="grid w-[520px] grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 shadow-xl">
                      {BUILDER_SLOTS.map((slot) => (
                        <Link
                          key={slot.category}
                          href={`/products?category=${slot.category}`}
                          onClick={() => setMegaOpen(false)}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--bg-surface)]"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[var(--accent-primary)]">
                            <CategoryIcon category={slot.category} />
                          </span>
                          <div>
                            <p className="text-sm font-medium text-[var(--text-primary)]">
                              {slot.label}
                            </p>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              Shop {slot.shortLabel}
                            </p>
                          </div>
                        </Link>
                      ))}
                      <div className="col-span-2 mt-1 border-t border-[var(--border-subtle)] pt-2">
                        <Link
                          href="/products"
                          onClick={() => setMegaOpen(false)}
                          className="block rounded-xl px-3 py-2 text-center text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-surface)]"
                        >
                          Browse All 8 Hardware Categories →
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <Link
                href="/builder"
                className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              >
                PC Builder
              </Link>
              <Link
                href="/bundles"
                className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              >
                Bundles
              </Link>
              <Link
                href="/community"
                className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              >
                Community
              </Link>
              <Link
                href="/stores"
                className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              >
                Stores
              </Link>
            </nav>
          </div>

          {/* Right: Search, Builder Pill, Theme, Cart, Account */}
          <div className="flex items-center gap-2">
            {/* Quick Search Button */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
              aria-label="Search hardware"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search parts...</span>
              <kbd className="font-mono-spec hidden rounded bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] lg:inline">
                Ctrl K
              </kbd>
            </button>

            {/* Live PC Builder Status Pill */}
            <Link
              href="/builder"
              className="hidden items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--accent-secondary)_35%,transparent)] bg-[color-mix(in_srgb,var(--accent-secondary)_12%,transparent)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-secondary)] lg:flex"
            >
              <Wrench className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              {builderSummary && builderSummary.selectedParts.length > 0 ? (
                <span className="font-mono-spec flex items-center gap-1.5">
                  <span>{builderSummary.selectedParts.length} parts</span>
                  <span className="text-[var(--text-secondary)]">·</span>
                  <span className="inline-flex items-center gap-0.5 text-[var(--accent-secondary)]">
                    <Zap className="h-3 w-3" />
                    {formatWattage(
                      builderSummary.compatibility.wattageBreakdown
                        .estimatedTotalWatts
                    )}
                  </span>
                  <span className="text-[var(--text-secondary)]">·</span>
                  <span>{formatPrice(builderSummary.totalPrice)}</span>
                </span>
              ) : (
                <span>Build a PC</span>
              )}
            </Link>

            <ThemeToggle />

            {/* Auth / Account */}
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium hover:border-[var(--accent-primary)]"
                >
                  <User className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span className="hidden max-w-24 truncate sm:inline">
                    {user.name.split(' ')[0]}
                  </span>
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-52 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 shadow-xl">
                    <div className="border-b border-[var(--border-subtle)] px-3 py-2">
                      <p className="truncate text-sm font-semibold">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {user.email}
                      </p>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <Link
                        href="/account"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-[var(--bg-surface)]"
                      >
                        <User className="h-4 w-4 text-[var(--text-secondary)]" />
                        My Account
                      </Link>
                      {isAdmin && (
                        <Link
                          href="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-[var(--accent-primary)] hover:bg-[var(--bg-surface)]"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          Admin Dashboard
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          setUserMenuOpen(false);
                          await logout();
                          router.refresh();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[var(--status-error)] hover:bg-[var(--bg-surface)]"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/login" className="hidden sm:inline-flex">
                <Button size="sm" variant="primary">
                  Sign In
                </Button>
              </Link>
            )}

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] md:hidden"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Nav */}
        {mobileMenuOpen && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1">
              <Link
                href="/products"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-[var(--bg-muted)]"
              >
                All Hardware
              </Link>
              <Link
                href="/builder"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-[var(--bg-muted)]"
              >
                PC Builder
              </Link>
              <Link
                href="/bundles"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-[var(--bg-muted)]"
              >
                Pre-Built Bundles
              </Link>
              <Link
                href="/community"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-[var(--bg-muted)]"
              >
                Community Builds
              </Link>
              {!user && (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-2"
                >
                  <Button className="w-full" size="sm">
                    Sign In / Register
                  </Button>
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Quick Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setSearchOpen(false)}
          />
          <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchQuery.trim()) {
                  setSearchOpen(false);
                  router.push(
                    `/products?q=${encodeURIComponent(searchQuery.trim())}`
                  );
                }
              }}
              className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-3"
            >
              <Search className="h-4 w-4 text-[var(--accent-primary)]" />
              <Input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Ryzen 7800X3D, RTX 4070 Super, Fractal North..."
                className="border-none bg-transparent px-1 focus:ring-0"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
              >
                <X className="h-4 w-4" />
              </button>
            </form>

            <div className="max-h-80 overflow-y-auto p-3">
              {searchQuery.trim().length < 2 ? (
                <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  Type at least 2 characters to search across 8 PC hardware
                  categories.
                </p>
              ) : isSearching ? (
                <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  Searching catalog...
                </p>
              ) : searchResults && searchResults.items.length > 0 ? (
                <div className="space-y-1">
                  {searchResults.items.map((prod) => (
                    <Link
                      key={prod.id}
                      href={`/products/${prod.slug}`}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-[var(--bg-surface)]"
                    >
                      <img
                        src={
                          prod.primaryImageUrl ??
                          'https://placehold.co/80x80/28211d/f5efe6?text=Part'
                        }
                        alt={prod.name}
                        className="h-10 w-10 rounded-lg border border-[var(--border-subtle)] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {prod.name}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {prod.brand} · {prod.category.replace('_', ' ')}
                        </p>
                      </div>
                      <span className="font-mono-spec text-sm font-semibold text-[var(--accent-primary)]">
                        {formatPrice(prod.effectivePrice)}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  No components matched &ldquo;{searchQuery}&rdquo;.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
