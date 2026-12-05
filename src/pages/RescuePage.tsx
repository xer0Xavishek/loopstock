import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Gift, Layers, Tag } from 'lucide-react';
import { useLoopstock } from '../context/LoopstockContext';
import {
  avgDemand,
  calculateImpact,
  expiryRisk,
  suggestRescue,
} from '../lib/inventory';
import { categoryLabel, formatCurrency, formatDateShort, formatKg } from '../lib/format';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import type { Batch, RescueActionType, SKU } from '../types/inventory';

interface RescueCandidate {
  sku: SKU;
  batch: Batch;
  avg: number;
  riskScore: number;
  daysLeft: number;
  status: 'red' | 'amber' | 'green';
  action: Exclude<RescueActionType, 'none'>;
  markdownPct: number;
  reason: string;
  surplusQty: number;
  projectedKg: number;
  projectedRevenue: number;
  projectedCo2e: number;
}

function actionLabel(action: Exclude<RescueActionType, 'none'>, markdownPct: number): string {
  if (action === 'donate') return 'Donate Batch';
  if (action === 'bundle') return `Bundle (${Math.round(markdownPct * 100)}% Off)`;
  return `Apply ${Math.round(markdownPct * 100)}% Markdown`;
}

function ActionIcon({ action }: { action: Exclude<RescueActionType, 'none'> }) {
  if (action === 'donate') return <Gift className="w-4 h-4" aria-hidden="true" />;
  if (action === 'bundle') return <Layers className="w-4 h-4" aria-hidden="true" />;
  return <Tag className="w-4 h-4" aria-hidden="true" />;
}

export function RescuePage() {
  const { state, rescueBatch } = useLoopstock();
  const { skus, currentDate, storeProfile } = state;

  const candidates = useMemo<RescueCandidate[]>(() => {
    const items: RescueCandidate[] = [];
    for (const sku of skus) {
      const avg = avgDemand(sku.dailySales);
      for (const batch of sku.batches) {
        if (batch.qty <= 0) continue;
        const risk = expiryRisk(batch, avg, currentDate);
        const suggestion = suggestRescue(batch, avg, currentDate);
        if (suggestion.action === 'none') continue;

        const impact = calculateImpact({
          units: batch.qty,
          unitWeightKg: sku.unitWeightKg,
          unitPrice: sku.unitPrice,
          action: suggestion.action,
          markdownPct: suggestion.markdownPct,
        });

        items.push({
          sku,
          batch,
          avg,
          riskScore: risk.score,
          daysLeft: risk.daysLeft,
          status: risk.status,
          action: suggestion.action,
          markdownPct: suggestion.markdownPct,
          reason: suggestion.reason,
          surplusQty: suggestion.surplusQty,
          projectedKg: impact.kgSaved,
          projectedRevenue: impact.moneyRecovered,
          projectedCo2e: impact.co2eAvoidedKg,
        });
      }
    }

    return items.sort(
      (a, b) => a.daysLeft - b.daysLeft || b.riskScore - a.riskScore || b.surplusQty - a.surplusQty,
    );
  }, [skus, currentDate]);

  const summary = useMemo(() => {
    return candidates.reduce(
      (acc, c) => ({
        kg: acc.kg + c.projectedKg,
        revenue: acc.revenue + c.projectedRevenue,
      }),
      { kg: 0, revenue: 0 },
    );
  }, [candidates]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D4C9A8]">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-[#1F6E5A]">
            04 / Second-Loop Rescue Queue
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#263522] mt-0.5">
            Near-Expiry Rescue Actions
          </h1>
        </div>
        <Link
          to="/impact"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F6E5A] hover:underline"
        >
          <span>Inspect Impact Ledger</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Queue Summary Strip */}
      <div className="shell-light">
        <div className="surface-glass p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-l-4 border-l-[#E5AE32]">
          <div className="text-sm text-[#263522]">
            <strong className="tabular-nums">{candidates.length}</strong> batch
            {candidates.length === 1 ? '' : 'es'} projected to miss normal sell-through before
            expiry.
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#3B5235] tabular-nums">
            <span>
              At-risk stock:{' '}
              <strong className="text-[#263522]">{formatKg(summary.kg)}</strong>
            </span>
            <span>
              Recoverable revenue:{' '}
              <strong className="text-[#1F6E5A]">
                {formatCurrency(summary.revenue, storeProfile.currencyCode)}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Action Cards */}
      {candidates.length === 0 ? (
        <EmptyState
          title="No near-expiry surplus batches in queue"
          description="Every active batch is projected to sell through before expiry, or has already been rescued. Advance days with Simulate next day to watch new batches enter the window."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {candidates.map((item) => {
            const btnColors =
              item.action === 'donate'
                ? 'bg-[#263522] hover:bg-[#1B2718] text-[#E5AE32]'
                : item.action === 'bundle'
                  ? 'bg-[#1F6E5A] hover:bg-[#175445] text-[#F6EED3]'
                  : 'bg-[#C2452D] hover:bg-[#A33621] text-[#FAF6E8]';

            return (
              <div key={`${item.sku.id}-${item.batch.batchId}`} className="shell-light">
                <div className="surface-glass p-5 h-full flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4A5E44]">
                          {categoryLabel(item.sku.category)} · {item.batch.batchId}
                        </span>
                        <h2 className="text-lg font-semibold text-[#263522] mt-0.5">
                          {item.sku.name}
                        </h2>
                      </div>
                      <StatusBadge status={item.status} daysLeft={item.daysLeft} />
                    </div>

                    <p className="text-sm text-[#3B5235] bg-[#EFE6C9]/65 border border-[#D4C9A8] rounded-[2px] px-3 py-2">
                      {item.reason}
                    </p>

                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div className="p-2.5 rounded-[2px] bg-[#FAF6E8] border border-[#E4DBC0]">
                        <div className="text-[#64785E]">Batch / Surplus</div>
                        <div className="font-semibold text-[#263522] mt-0.5">
                          {item.batch.qty} / {item.surplusQty} u
                        </div>
                      </div>
                      <div className="p-2.5 rounded-[2px] bg-[#FAF6E8] border border-[#E4DBC0]">
                        <div className="text-[#64785E]">Expires</div>
                        <div className="font-semibold text-[#263522] mt-0.5">
                          {formatDateShort(item.batch.expiryDate)}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-[2px] bg-[#FAF6E8] border border-[#E4DBC0]">
                        <div className="text-[#64785E]">Risk Score</div>
                        <div className="font-semibold text-[#B83B24] mt-0.5">
                          {item.riskScore}/100
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#D8CEB0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-[#3B5235] tabular-nums">
                      Saves <strong className="text-[#263522]">{formatKg(item.projectedKg)}</strong>{' '}
                      · Recovers{' '}
                      <strong className="text-[#1F6E5A]">
                        {formatCurrency(item.projectedRevenue, storeProfile.currencyCode)}
                      </strong>{' '}
                      · {item.projectedCo2e.toFixed(1)} kg CO₂e
                    </div>
                    <button
                      type="button"
                      onClick={() => rescueBatch(item.sku.id, item.batch.batchId)}
                      className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wide rounded-[2px] transition-colors duration-150 cursor-pointer shrink-0 ${btnColors}`}
                    >
                      <ActionIcon action={item.action} />
                      <span>{actionLabel(item.action, item.markdownPct)}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
