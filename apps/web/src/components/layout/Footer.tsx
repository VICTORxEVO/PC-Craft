import Link from 'next/link';
import { Cpu } from 'lucide-react';
import { BUILDER_SLOTS } from '@ibuildit/shared';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-1">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white">
              <Cpu className="h-4 w-4" />
            </span>
            <span className="font-display text-base font-bold">I Build It</span>
          </Link>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            Morocco&apos;s PC hardware price &amp; stock comparison platform and
            deterministic custom rig builder. Compare SetupGame, UltraPC,
            PCGamer.ma, AtlasGaming, and Iris.ma in real time.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
            Core Hardware
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
            {BUILDER_SLOTS.slice(0, 4).map((slot) => (
              <li key={slot.category}>
                <Link
                  href={`/products?category=${slot.category}`}
                  className="hover:text-[var(--accent-primary)]"
                >
                  {slot.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
            Graphics & Power
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
            {BUILDER_SLOTS.slice(4).map((slot) => (
              <li key={slot.category}>
                <Link
                  href={`/products?category=${slot.category}`}
                  className="hover:text-[var(--accent-primary)]"
                >
                  {slot.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
            Platform
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
            <li>
              <Link
                href="/builder"
                className="hover:text-[var(--accent-primary)]"
              >
                Interactive PC Builder
              </Link>
            </li>
            <li>
              <Link
                href="/bundles"
                className="hover:text-[var(--accent-primary)]"
              >
                Pre-Built PC Bundles
              </Link>
            </li>
            <li>
              <Link
                href="/community"
                className="hover:text-[var(--accent-primary)]"
              >
                Community Showcase
              </Link>
            </li>
            <li>
              <Link
                href="/stores"
                className="hover:text-[var(--accent-primary)]"
              >
                Moroccan Stores (42)
              </Link>
            </li>
            <li>
              <Link
                href="/account"
                className="hover:text-[var(--accent-primary)]"
              >
                Customer Account
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[var(--border-subtle)] py-5 text-center text-xs text-[var(--text-secondary)]">
        © {new Date().getFullYear()} I Build It. Crafted with warm precision.
      </div>
    </footer>
  );
}
