'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Cpu, Lock, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { LoginInputSchema } from '@ibuildit/shared';
import { useAuth } from '@/components/providers/AppProviders';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import type { UserDto } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = LoginInputSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Invalid credentials');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: UserDto }>('/auth/login', {
        method: 'POST',
        body: parsed.data,
      });
      await refreshAuth();
      toast.success(`Welcome back, ${res.user.name.split(' ')[0]}!`);
      router.push(res.user.role === 'ADMIN' ? '/admin' : '/');
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to sign in right now'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="warm-hero-glow flex min-h-screen flex-col justify-between p-4 sm:p-8">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Storefront
        </Link>
        <ThemeToggle />
      </div>

      <div className="mx-auto my-8 grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl md:grid-cols-2">
        {/* Warm Brand Panel */}
        <div className="flex flex-col justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 md:border-b-0 md:border-r">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white">
                <Cpu className="h-5 w-5" />
              </span>
              <span className="font-display text-lg font-bold">I Build It</span>
            </div>
            <h1 className="mt-8 text-3xl font-bold leading-tight">
              Welcome back to your workshop.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Sign in to access your saved custom PC builds, track Cash on
              Delivery orders across devices, and manage your shipping details.
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs">
            <p className="font-semibold text-[var(--accent-secondary)]">
              Local Demo Accounts
            </p>
            <div className="mt-2 space-y-1.5 font-mono-spec text-[var(--text-secondary)]">
              <button
                type="button"
                onClick={() => {
                  setEmail('builder@ibuildit.com');
                  setPassword('Builder123!');
                }}
                className="block cursor-pointer text-left hover:text-[var(--accent-primary)]"
              >
                Customer: builder@ibuildit.com / Builder123!
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@ibuildit.com');
                  setPassword('Admin123!');
                }}
                className="block cursor-pointer text-left hover:text-[var(--accent-primary)]"
              >
                Admin: admin@ibuildit.com / Admin123!
              </button>
            </div>
          </div>
        </div>

        {/* Form Panel */}
        <Card className="rounded-none border-0 bg-transparent p-8">
          <Badge tone="accent">Multi-Device Session</Badge>
          <h2 className="mt-3 text-2xl font-bold">Sign In</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Don&apos;t have an account?{' '}
            <Link
              href="/register"
              className="font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Create one
            </Link>
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-[color-mix(in_srgb,var(--status-error)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] px-3.5 py-2.5 text-sm text-[var(--status-error)]">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-secondary)]" />
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-secondary)]" />
                <Input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-10"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full"
              size="lg"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
        </Card>
      </div>

      <div />
    </div>
  );
}
