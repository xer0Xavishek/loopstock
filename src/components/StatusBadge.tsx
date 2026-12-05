import { AlertTriangle, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import type { ExpiryStatus } from '../types/inventory';

interface StatusBadgeProps {
  status: ExpiryStatus;
  label?: string;
  daysLeft?: number;
}

const STYLES: Record<
  ExpiryStatus,
  { container: string; text: string; defaultLabel: string; Icon: typeof AlertTriangle }
> = {
  red: {
    container: 'bg-[#FDF1EE] border-[#EAB8AE] text-[#B83B24]',
    text: 'Critical',
    defaultLabel: 'Critical',
    Icon: AlertTriangle,
  },
  amber: {
    container: 'bg-[#FEF9E7] border-[#EED38A] text-[#9A6708]',
    text: 'Watch',
    defaultLabel: 'Watch',
    Icon: Clock,
  },
  green: {
    container: 'bg-[#ECF7F2] border-[#A7D7C5] text-[#175445]',
    text: 'Healthy',
    defaultLabel: 'Healthy',
    Icon: CheckCircle2,
  },
};

/**
 * Accessible status badge pairing Lean Canvas colors with explicit text and linear icon.
 */
export function StatusBadge({ status, label, daysLeft }: StatusBadgeProps) {
  const { container, defaultLabel, Icon } = STYLES[status];
  const suffix =
    typeof daysLeft === 'number'
      ? daysLeft < 0
        ? ' · Expired'
        : daysLeft === 0
          ? ' · Today'
          : ` · ${daysLeft}d`
      : '';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-[2px] border tabular-nums ${container}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>
        {label ?? defaultLabel}
        {suffix}
      </span>
    </span>
  );
}

/**
 * High-visibility FEFO picking badge rendered on the earliest-expiring active batch.
 */
export function SellFirstBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-[2px] bg-[#263522] text-[#E5AE32] border border-[#3B5235]">
      <Sparkles className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
      <span>Sell this first</span>
    </span>
  );
}
