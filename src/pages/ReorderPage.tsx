import { useMemo, useState } from 'react';
import { Download, RotateCcw, ShoppingCart, Truck } from 'lucide-react';
import { useLoopstock } from '../context/LoopstockContext';
import {
  avgDemand,
  daysOfCover,
  getOnHand,
  getOnOrderForSku,
  orderQty,
  reorderPoint,
  REVIEW_PERIOD_DAYS,
  safetyStock,
  SERVICE_LEVEL_Z,
  stdDemand,
} from '../lib/inventory';
import { buildReorderCsv } from '../lib/simulation';
import { categoryLabel, formatDateShort } from '../lib/format';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import type { ServiceLevel } from '../types/inventory';

const SERVICE_LEVELS: ServiceLevel[] = [90, 95, 99];

export function ReorderPage() {
  const { state, setServiceLevel, setGlobalLeadTime, placeOrder } = useLoopstock();
  const { skus, pendingOrders, serviceLevel, globalLeadTimeDays, currentDate } = state;

  const [showAllSkus, setShowAllSkus] = useState(false);

  const computedRows = useMemo(() => {
    return skus
      .map((sku) => {
        const avg = avgDemand(sku.dailySales);
        const std = stdDemand(sku.dailySales);
        const effectiveLeadTime = globalLeadTimeDays ?? sku.supplierLeadTimeDays;
        const ss = safetyStock(std, effectiveLeadTime, serviceLevel);
        const rop = reorderPoint(avg, std, effectiveLeadTime, serviceLevel);
        const onHand = getOnHand(sku.batches);
        const onOrder = getOnOrderForSku(pendingOrders, sku.id);
        const qty = orderQty({
          reorderPoint: rop,
          avgDailyDemand: avg,
          onHand,
          onOrder,
          reviewPeriodDays: REVIEW_PERIOD_DAYS,
        });
        const cover = daysOfCover(onHand, avg);
        const atStockoutRisk = onHand <= rop;
        const urgencyRank =
          onHand === 0
            ? -1000
            : cover - effectiveLeadTime;

        return {
          sku,
          avg,
          std,
          effectiveLeadTime,
          ss,
          rop,
          onHand,
          onOrder,
          qty,
          cover,
          atStockoutRisk,
          urgencyRank,
        };
      })
      .sort((a, b) => {
        if (a.atStockoutRisk !== b.atStockoutRisk) return a.atStockoutRisk ? -1 : 1;
        if (a.urgencyRank !== b.urgencyRank) return a.urgencyRank - b.urgencyRank;
        return b.qty - a.qty;
      });
  }, [skus, pendingOrders, serviceLevel, globalLeadTimeDays]);

  const actionableRows = useMemo(
    () => computedRows.filter((r) => r.qty > 0),
    [computedRows],
  );

  const displayedRows = showAllSkus ? computedRows : actionableRows;

  const handleExportCsv = () => {
    const csv = buildReorderCsv(
      actionableRows.map((r) => ({
        skuId: r.sku.id,
        name: r.sku.name,
        qty: r.qty,
        leadTimeDays: r.effectiveLeadTime,
      })),
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `loopstock-reorder-${currentDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const sliderDisplayValue = globalLeadTimeDays ?? 3;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D4C9A8]">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-[#1F6E5A]">
            03 / Smart Replenishment
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#263522] mt-0.5">
            What to Order Today
          </h1>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={actionableRows.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wide rounded-[2px] bg-[#1F6E5A] hover:bg-[#175445] disabled:opacity-50 disabled:cursor-not-allowed text-[#F6EED3] transition-colors duration-150 cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Export order list (CSV)</span>
        </button>
      </div>

      {/* Live Policy Controls: Lead-Time Slider + Service Level */}
      <div className="shell-light">
        <div className="surface-glass p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-6 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="lead-time-slider"
                className="text-xs font-semibold uppercase tracking-wider text-[#263522]"
              >
                Supplier Lead-Time Scenario (Global 1–14 Days)
              </label>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 text-xs font-semibold rounded-[2px] bg-[#263522] text-[#E5AE32] tabular-nums">
                  {globalLeadTimeDays === null
                    ? 'Per-SKU Baseline (1–7d)'
                    : `Global Override: ${globalLeadTimeDays}d`}
                </span>
                {globalLeadTimeDays !== null && (
                  <button
                    type="button"
                    onClick={() => setGlobalLeadTime(null)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1F6E5A] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            <input
              id="lead-time-slider"
              type="range"
              min={1}
              max={14}
              step={1}
              value={sliderDisplayValue}
              onChange={(e) => setGlobalLeadTime(Number(e.target.value))}
              className="w-full accent-[#1F6E5A] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-[#4A5E44] tabular-nums">
              <span>1d (Fast local)</span>
              <span>7d (Normal max)</span>
              <span>14d (Severe delay)</span>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-2">
            <span
              id="service-level-label"
              className="block text-xs font-semibold uppercase tracking-wider text-[#263522]"
            >
              Target Service Level (Safety Stock z)
            </span>
            <div
              role="group"
              aria-labelledby="service-level-label"
              className="grid grid-cols-3 gap-2"
            >
              {SERVICE_LEVELS.map((lvl) => {
                const active = serviceLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setServiceLevel(lvl)}
                    aria-pressed={active}
                    className={`py-2 px-2.5 text-xs font-semibold rounded-[2px] border transition-colors duration-150 cursor-pointer tabular-nums ${
                      active
                        ? 'bg-[#1F6E5A] text-[#F6EED3] border-[#1F6E5A]'
                        : 'bg-[#FAF6E8] text-[#263522] border-[#D4C9A8] hover:border-[#1F6E5A]'
                    }`}
                  >
                    {lvl}% (z={SERVICE_LEVEL_Z[lvl]})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-2 flex flex-col items-start lg:items-end justify-center gap-1.5">
            <div className="text-xs text-[#4A5E44] tabular-nums">
              <strong className="text-lg text-[#263522]">{actionableRows.length}</strong> SKUs to
              reorder
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[#3B5235] cursor-pointer">
              <input
                type="checkbox"
                checked={showAllSkus}
                onChange={(e) => setShowAllSkus(e.target.checked)}
                className="accent-[#1F6E5A] rounded-[2px]"
              />
              <span>Show all {skus.length} SKUs</span>
            </label>
          </div>
        </div>
      </div>

      {/* In-Transit Deliveries Strip */}
      {pendingOrders.length > 0 && (
        <div className="shell-light">
          <div className="surface-glass p-4 border-l-4 border-l-[#1F6E5A]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1F6E5A] mb-2">
              <Truck className="w-4 h-4" aria-hidden="true" />
              <span>In-Transit Orders ({pendingOrders.length})</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {pendingOrders.map((order) => (
                <div
                  key={order.orderId}
                  className="px-2.5 py-1.5 rounded-[2px] bg-[#EFE6C9]/80 border border-[#D4C9A8] text-xs text-[#263522] tabular-nums"
                >
                  <span className="font-semibold">{order.qty}×</span> {order.skuName} · Arrives{' '}
                  <span className="font-medium text-[#1F6E5A]">
                    {formatDateShort(order.arrivalDate)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Reorder Table */}
      {displayedRows.length === 0 ? (
        <EmptyState
          title="All SKUs are adequately stocked"
          description="Under the current lead-time and service-level settings, no SKUs require replenishment today."
          actionLabel="Show all SKUs"
          onAction={() => setShowAllSkus(true)}
        />
      ) : (
        <div className="shell-light">
          <div className="surface-glass overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm min-w-[820px]">
              <thead>
                <tr className="border-b border-[#D4C9A8] bg-[#EFE6C9]/70 text-xs uppercase tracking-wider text-[#3B5235]">
                  <th scope="col" className="py-3 px-4 font-semibold">
                    SKU
                  </th>
                  <th scope="col" className="py-3 px-3 font-semibold">
                    Urgency
                  </th>
                  <th scope="col" className="py-3 px-3 text-right font-semibold">
                    On Hand
                  </th>
                  <th scope="col" className="py-3 px-3 text-right font-semibold">
                    On Order
                  </th>
                  <th scope="col" className="py-3 px-3 text-right font-semibold">
                    Cover
                  </th>
                  <th scope="col" className="py-3 px-3 text-right font-semibold">
                    Lead Time
                  </th>
                  <th scope="col" className="py-3 px-3 text-right font-semibold">
                    Safety / ROP
                  </th>
                  <th scope="col" className="py-3 px-3 text-right font-semibold">
                    Order Qty
                  </th>
                  <th scope="col" className="py-3 px-4 text-right font-semibold">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DBC0]">
                {displayedRows.map((row) => {
                  const badgeStatus =
                    row.onHand === 0 || row.cover < row.effectiveLeadTime
                      ? 'red'
                      : row.atStockoutRisk
                        ? 'amber'
                        : 'green';
                  const badgeLabel =
                    row.onHand === 0
                      ? 'Stocked out'
                      : row.atStockoutRisk
                        ? 'Stockout risk'
                        : 'Covered';

                  return (
                    <tr
                      key={row.sku.id}
                      className="hover:bg-[#EFE6C9]/45 transition-colors duration-150"
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#263522]">{row.sku.name}</div>
                        <div className="text-xs text-[#64785E] tabular-nums">
                          {row.sku.id} · {categoryLabel(row.sku.category)} · Avg {row.avg.toFixed(1)}
                          /d
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={badgeStatus} label={badgeLabel} />
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[#263522] tabular-nums">
                        {row.onHand}
                      </td>
                      <td className="py-3 px-3 text-right text-[#1F6E5A] font-medium tabular-nums">
                        {row.onOrder}
                      </td>
                      <td className="py-3 px-3 text-right text-[#3B5235] tabular-nums">
                        {Number.isFinite(row.cover) ? `${row.cover.toFixed(1)}d` : '∞'}
                      </td>
                      <td className="py-3 px-3 text-right text-[#3B5235] tabular-nums">
                        {row.effectiveLeadTime}d
                      </td>
                      <td className="py-3 px-3 text-right text-xs text-[#4A5E44] tabular-nums">
                        <div>SS {Math.ceil(row.ss)}</div>
                        <div>ROP {Math.ceil(row.rop)}</div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-[2px] font-semibold ${
                            row.qty > 0
                              ? 'bg-[#263522] text-[#E5AE32]'
                              : 'text-[#64785E]'
                          }`}
                        >
                          {row.qty}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={row.qty <= 0}
                          onClick={() =>
                            placeOrder(row.sku.id, row.qty, row.effectiveLeadTime)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-[2px] bg-[#1F6E5A] hover:bg-[#175445] disabled:opacity-40 disabled:cursor-not-allowed text-[#F6EED3] transition-colors duration-150 cursor-pointer"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Order</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
