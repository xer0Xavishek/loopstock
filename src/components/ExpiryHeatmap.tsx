import { useMemo } from 'react';
import { addDaysISO, diffDaysISO } from '../lib/inventory';
import { formatDateShort } from '../lib/format';
import type { SKU } from '../types/inventory';
import { EmptyState } from './EmptyState';

interface ExpiryHeatmapProps {
  skus: readonly SKU[];
  currentDate: string;
}

const WINDOW_DAYS = 14;

function cellColorClass(units: number): string {
  if (units <= 0) return 'bg-[#EFE6C9]/45 text-transparent border-[#E2D8BA]';
  if (units <= 6) return 'bg-[#FEF3C7] text-[#9A6708] border-[#E5AE32]';
  if (units <= 15) return 'bg-[#FDE2C8] text-[#9E421B] border-[#DF8B57]';
  return 'bg-[#C2452D] text-[#FAF6E8] border-[#9E321E] font-semibold';
}

/**
 * 14-day expiry exposure matrix (SKU × next 14 days), colored by expiring unit count.
 */
export function ExpiryHeatmap({ skus, currentDate }: ExpiryHeatmapProps) {
  const days = useMemo(
    () => Array.from({ length: WINDOW_DAYS }, (_, idx) => addDaysISO(currentDate, idx)),
    [currentDate],
  );

  const rows = useMemo(() => {
    return skus
      .map((sku) => {
        const dayCounts = days.map((dayIso) => {
          return sku.batches.reduce((sum, batch) => {
            if (batch.qty <= 0) return sum;
            return batch.expiryDate === dayIso ? sum + batch.qty : sum;
          }, 0);
        });
        const totalExpiring = dayCounts.reduce((a, b) => a + b, 0);
        const earliestDelta = sku.batches
          .filter((b) => b.qty > 0)
          .reduce(
            (min, b) => Math.min(min, diffDaysISO(b.expiryDate, currentDate)),
            Infinity,
          );
        return { sku, dayCounts, totalExpiring, earliestDelta };
      })
      .filter((row) => row.totalExpiring > 0)
      .sort((a, b) => a.earliestDelta - b.earliestDelta || b.totalExpiring - a.totalExpiring);
  }, [skus, days, currentDate]);

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No batches expiring in the next 14 days"
        description="Every batch currently on shelf has more than 14 days of remaining shelf life."
      />
    );
  }

  return (
    <div className="shell-light">
      <div className="surface-glass p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#1F6E5A]">
              14-Day Expiry Heatmap
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-[#263522]">
              Units expiring by SKU &amp; calendar day
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4A5E44]">
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded-[2px] bg-[#FEF3C7] border border-[#E5AE32]" />
              1–6 units
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded-[2px] bg-[#FDE2C8] border border-[#DF8B57]" />
              7–15 units
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded-[2px] bg-[#C2452D] border border-[#9E321E]" />
              16+ units
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs min-w-[700px]">
            <thead>
              <tr className="border-b border-[#D4C9A8] text-[#4A5E44]">
                <th scope="col" className="text-left py-2 pr-3 font-semibold sticky left-0 bg-[#FAF6E8] z-10">
                  SKU
                </th>
                {days.map((dayIso, idx) => (
                  <th
                    key={dayIso}
                    scope="col"
                    className="py-2 px-1 text-center font-medium tabular-nums whitespace-nowrap"
                  >
                    <div className="text-[10px] uppercase text-[#64785E]">
                      {idx === 0 ? 'Today' : `+${idx}d`}
                    </div>
                    <div>{formatDateShort(dayIso)}</div>
                  </th>
                ))}
                <th scope="col" className="py-2 pl-3 text-right font-semibold">
                  14d Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DBC0]">
              {rows.map(({ sku, dayCounts, totalExpiring }) => (
                <tr key={sku.id} className="hover:bg-[#EFE6C9]/45 transition-colors duration-150">
                  <th
                    scope="row"
                    className="py-2 pr-3 text-left font-medium text-[#263522] sticky left-0 bg-[#FAF6E8] z-10 whitespace-nowrap"
                  >
                    <div>{sku.name}</div>
                    <div className="text-[11px] font-normal text-[#64785E] capitalize">
                      {sku.category}
                    </div>
                  </th>
                  {dayCounts.map((units, idx) => {
                    const dayIso = days[idx];
                    return (
                      <td key={dayIso} className="p-0.5 text-center">
                        <div
                          aria-label={
                            units > 0
                              ? `${sku.name}: ${units} units expiring on ${formatDateShort(dayIso)}`
                              : `${sku.name}: no units expiring on ${formatDateShort(dayIso)}`
                          }
                          title={
                            units > 0
                              ? `${sku.name} · ${formatDateShort(dayIso)}: ${units} units expiring`
                              : undefined
                          }
                          className={`h-7 flex items-center justify-center rounded-[2px] border tabular-nums ${cellColorClass(units)}`}
                        >
                          {units > 0 ? units : '·'}
                        </div>
                      </td>
                    );
                  })}
                  <td className="py-2 pl-3 text-right font-semibold text-[#263522] tabular-nums">
                    {totalExpiring}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
