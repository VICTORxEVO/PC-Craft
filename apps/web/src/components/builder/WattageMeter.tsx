'use client';

import { Zap } from 'lucide-react';
import type { WattageBreakdown } from '@ibuildit/shared';
import { Badge, Card } from '@/components/ui/primitives';
import { formatWattage } from '@/lib/format';

export function WattageMeter({
  breakdown,
  selectedPsuWattage,
}: {
  breakdown: WattageBreakdown;
  selectedPsuWattage?: number | null;
}) {
  const { estimatedTotalWatts, recommendedPsuWatts } = breakdown;
  const referenceCap =
    selectedPsuWattage ?? Math.max(recommendedPsuWatts, 550);
  const fillPct =
    referenceCap > 0
      ? Math.min(100, Math.round((estimatedTotalWatts / referenceCap) * 100))
      : 0;

  const isInsufficient =
    selectedPsuWattage != null && selectedPsuWattage < estimatedTotalWatts;
  const isTight =
    !isInsufficient &&
    selectedPsuWattage != null &&
    selectedPsuWattage < recommendedPsuWatts;

  const barColor = isInsufficient
    ? 'bg-[var(--status-error)]'
    : isTight
      ? 'bg-[var(--status-warn)]'
      : 'bg-[var(--status-ok)]';

  const subsystems = [
    { label: 'CPU', watts: breakdown.cpu },
    { label: 'GPU', watts: breakdown.gpu },
    { label: 'Board', watts: breakdown.motherboard },
    { label: 'RAM', watts: breakdown.ram },
    { label: 'Storage', watts: breakdown.storage },
    { label: 'Cooling', watts: breakdown.cooling },
  ].filter((s) => s.watts > 0);

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-secondary)]">
            <Zap className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Estimated Power Draw
            </p>
            <p className="font-mono-spec text-xl font-bold text-[var(--text-primary)]">
              {formatWattage(estimatedTotalWatts)}
              {selectedPsuWattage ? (
                <span className="text-sm font-normal text-[var(--text-secondary)]">
                  {' '}
                  / {formatWattage(selectedPsuWattage)} PSU
                </span>
              ) : null}
            </p>
          </div>
        </div>

        {recommendedPsuWatts > 0 && (
          <Badge
            tone={isInsufficient ? 'error' : isTight ? 'warn' : 'amber'}
            className="font-mono-spec"
          >
            Rec. {formatWattage(recommendedPsuWatts)}+
          </Badge>
        )}
      </div>

      {/* Progress Bar */}
      <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${fillPct}%` }}
        />
      </div>

      {subsystems.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {subsystems.map((sub) => (
            <span
              key={sub.label}
              className="font-mono-spec rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
            >
              {sub.label}: {sub.watts}W
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}
