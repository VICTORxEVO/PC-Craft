'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Cpu, Lock, Mail, Phone, User } from 'lucide-react';
import { toast } from 'sonner';
import { RegisterInputSchema } from '@ibuildit/shared';
import { useAuth } from '@/components/providers/AppProviders';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import type { UserDto } from '@/lib/types';

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = RegisterInputSchema.safeParse({
      name,
      email,
      password,
      phone: phone.trim() || undefined,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Please check your input');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: UserDto }>('/auth/register', {
        method: 'POST',
        body: parsed.data,
      });
      await refreshAuth();
      toast.success(`Account created! Welcome, ${res.user.name.split(' ')[0]}.`);
      router.push('/');
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to create account'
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
        <div className="flex flex-col justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 md:border-b-0 md:border-r">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white">
                <Cpu className="h-5 w-5" />
              </span>
              <span className="font-display text-lg font-bold">I Build It</span>
            </div>
            <h1 className="mt-8 text-3xl font-bold leading-tight">
              Build smarter. Save every rig.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Create your free builder account to save custom 8-slot PC builds,
              share links, and track Cash on Delivery orders from one dashboard.
            </p>
          </div>
          <ul className="mt-8 space-y-2 text-xs text-[var(--text-secondary)]">
            <li>• Zero-guesswork compatibility & wattage checks</li>
            <li>• Faster COD checkout with saved shipping info</li>
            <li>• Secure multi-device login sessions</li>
          </ul>
        </div>

        <Card className="rounded-none border-0 bg-transparent p-8">
          <Badge tone="amber">Free Builder Account</Badge>
          <h2 className="mt-3 text-2xl font-bold">Create Account</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Already have an account?{' '}
            <Link
              href="/login"
              className="font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Sign in
            </Link>
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
            {errorMsg && (
              <div className="rounded-xl border border-[color-mix(in_srgb,var(--status-error)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] px-3.5 py-2.5 text-sm text-[var(--status-error)]">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-secondary)]" />
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sami Benali"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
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
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Phone Number (Optional, for COD)
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-secondary)]" />
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+213 555 123 456"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Password (min. 8 characters)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-secondary)]" />
                <Input
                  type="password"
                  required
                  minLength={8}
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
              {submitting ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>
        </Card>
      </div>

      <div />
    </div>
  );
}
