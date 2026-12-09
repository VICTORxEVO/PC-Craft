'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Laptop,
  LogOut,
  MapPin,
  ShieldAlert,
  User,
} from 'lucide-react';
import { UpdateProfileInputSchema } from '@ibuildit/shared';
import {
  clearSessionQueryCaches,
  useAuth,
} from '@/components/providers/AppProviders';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import type { UserDto } from '@/lib/types';

export default function AccountProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, activeSessionsCount, refreshAuth } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [streetAddress, setStreetAddress] = useState(user?.streetAddress ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [isRevokingAll, setIsRevokingAll] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name ?? '');
      setPhone(user.phone ?? '');
      setCity(user.city ?? '');
      setStreetAddress(user.streetAddress ?? '');
    }
  }, [user]);

  if (!user) return null;

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();

    const parsed = UpdateProfileInputSchema.safeParse({
      name: name.trim(),
      phone: phone.trim() ? phone.trim() : null,
      city: city.trim() ? city.trim() : null,
      streetAddress: streetAddress.trim() ? streetAddress.trim() : null,
    });

    if (!parsed.success) {
      const first = parsed.error.issues[0];
      toast.error(first?.message ?? 'Please check your profile inputs.');
      return;
    }

    setIsSaving(true);
    try {
      await apiFetch<{ user: UserDto }>('/auth/profile', {
        method: 'PATCH',
        body: parsed.data,
      });
      await refreshAuth();
      toast.success('Profile & default COD shipping address updated!');
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to update profile'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogoutAllDevices = async () => {
    setIsRevokingAll(true);
    try {
      const res = await apiFetch<{ success: boolean; revokedSessions: number }>(
        '/auth/logout-all',
        { method: 'POST' }
      );
      clearSessionQueryCaches(queryClient);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success(
        `Signed out of all devices (${res.revokedSessions} session${res.revokedSessions === 1 ? '' : 's'} revoked)`
      );
      router.replace('/login');
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Could not revoke active sessions'
      );
    } finally {
      setIsRevokingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">
          Profile & Session Security
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage your contact details for faster Cash on Delivery checkout and
          control your active login sessions.
        </p>
      </div>

      {/* Profile & Default COD Shipping Form */}
      <Card className="p-6">
        <form onSubmit={handleSaveProfile} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
            <div className="flex items-center gap-2.5">
              <User className="h-5 w-5 text-[var(--accent-primary)]" />
              <div>
                <h2 className="font-display text-base font-bold">
                  Personal & Default COD Address
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Member since {formatDate(user.createdAt)}
                </p>
              </div>
            </div>
            <Badge>Auto-fills Checkout</Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">
                Full Name *
              </label>
              <Input
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">
                Account Email{' '}
                <span className="font-normal text-[var(--text-secondary)]">
                  (Verified)
                </span>
              </label>
              <Input value={user.email} disabled className="opacity-70" />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">
                Default Phone Number (COD Verification)
              </label>
              <Input
                type="tel"
                placeholder="+1 555 234 5678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">
                Default City / Governorate
              </label>
              <Input
                placeholder="Austin, TX"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Default Street Address
              </label>
              <Input
                placeholder="742 Evergreen Terrace, Apt 4B"
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isSaving}>
              <CheckCircle2 className="h-4 w-4" />
              {isSaving ? 'Saving Changes...' : 'Save Profile'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Multi-Device Session Security Card */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Laptop className="h-5 w-5 text-[var(--accent-secondary)]" />
              <h2 className="font-display text-base font-bold">
                Multi-Device Session Security
              </h2>
              <Badge tone="amber" className="font-mono-spec">
                {activeSessionsCount} active{' '}
                {activeSessionsCount === 1 ? 'device' : 'devices'}
              </Badge>
            </div>
            <p className="max-w-xl text-xs leading-relaxed text-[var(--text-secondary)]">
              Each login issues an HTTP-only rotating refresh token stored as a
              SHA-256 hash in PostgreSQL. Used a shared computer? Revoke all
              active device sessions immediately.
            </p>
          </div>

          <Button
            variant="outline"
            onClick={handleLogoutAllDevices}
            disabled={isRevokingAll}
            className="shrink-0 border-[color-mix(in_srgb,var(--status-error)_45%,transparent)] text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)]"
          >
            {isRevokingAll ? (
              'Revoking...'
            ) : (
              <>
                <ShieldAlert className="h-4 w-4" />
                Sign Out of All Devices
                <LogOut className="h-3.5 w-3.5" />
              </>
            )}
          </Button>
        </div>
      </Card>
    </div>
  );
}
