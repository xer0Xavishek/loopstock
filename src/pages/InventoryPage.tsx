import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { useLoopstock } from '../context/LoopstockContext';
import {
  avgDemand,
  daysOfCover,
  expiryRisk,
  getOnHand,
  getSkuExpiryStatus,
  sortFEFO,
} from '../lib/inventory';
import { categoryLabel, formatCurrency, formatDateShort } from '../lib/format';
import { EmptyState } from '../components/EmptyState';
import { SellFirstBadge, StatusBadge } from '../components/StatusBadge';
import type { Category, ExpiryStatus } from '../types/inventory';

type CategoryFilter = 'all' | Category;
type StatusFilter = 'all' | ExpiryStatus;

export function InventoryPage() {
  const { state } = useLoopstock();
  const { skus, currentDate, storeProfile } = state;

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    'PRC-001': true,
  });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skus
      .map((sku) => {
        const avg = avgDemand(sku.dailySales);
        const onHand = getOnHand(sku.batches);
        const cover = daysOfCover(onHand, avg);
        const fefoBatches = sortFEFO(sku.batches.filter((b) => b.qty > 0));
        const status = getSkuExpiryStatus(sku, currentDate);
        return { sku, avg, onHand, cover, fefoBatches, status };
      })
      .filter(({ sku, status }) => {
        if (categoryFilter !== 'all' && sku.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && status !== statusFilter) return false;
        if (
          q &&
          !sku.name.toLowerCase().includes(q) &&
          !sku.id.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [skus, query, categoryFilter, statusFilter, currentDate]);

  const toggleRow = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetFilters = () => {
    setQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-[#D4C9A8]">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-[#1F6E5A]">
            02 / FEFO Stock Ledger
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#263522] mt-0.5">
            Inventory &amp; Batch Queue
          </h1>
        </div>
        <p className="text-xs text-[#4A5E44]">
          Expand any SKU to inspect batches sorted First-Expired, First-Out (FEFO).
        </p>
      </div>

      {/* Search & Filters */}
      <div className="shell-light">
        <div className="surface-glass p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="inventory-search"
              className="block text-xs font-medium text-[#3B5235] mb-1"
            >
              Search SKU name or code
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#64785E] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="inventory-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Shampoo, Detergent, PRC-001..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-[2px] bg-[#FAF6E8] border border-[#D4C9A8] text-[#263522] placeholder:text-[#7B8B74] focus:outline-none focus:border-[#1F6E5A]"
              />
            </div>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="category-filter"
              className="block text-xs font-medium text-[#3B5235] mb-1"
            >
              Category
            </label>
            <select
              id="category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as CategoryFilter)}
              className="w-full px-3 py-2 text-sm rounded-[2px] bg-[#FAF6E8] border border-[#D4C9A8] text-[#263522] focus:outline-none focus:border-[#1F6E5A]"
            >
              <option value="all">All categories (30)</option>
              <option value="personal-care">Personal Care</option>
              <option value="home-care">Home Care</option>
              <option value="hygiene">Hygiene &amp; Paper</option>
              <option value="household">Household Utility</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="expiry-status-filter"
              className="block text-xs font-medium text-[#3B5235] mb-1"
            >
              Expiry status
            </label>
            <select
              id="expiry-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full px-3 py-2 text-sm rounded-[2px] bg-[#FAF6E8] border border-[#D4C9A8] text-[#263522] focus:outline-none focus:border-[#1F6E5A]"
            >
              <option value="all">All statuses</option>
              <option value="red">Critical (≤ 2d / surplus)</option>
              <option value="amber">Watch (3–7d)</option>
              <option value="green">Healthy (8+ days)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Semantic Inventory Table */}
      {rows.length === 0 ? (
        <EmptyState
          title="No matching SKUs found"
          description="No products match your current search or expiry filter. Try resetting filters to inspect all 30 SKUs."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="shell-light">
          <div className="surface-glass overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm min-w-[740px]">
              <thead>
                <tr className="border-b border-[#D4C9A8] bg-[#EFE6C9]/70 text-xs uppercase tracking-wider text-[#3B5235]">
                  <th scope="col" className="py-3 px-4 font-semibold">
                    SKU
                  </th>
                  <th scope="col" className="py-3 px-3 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="py-3 px-3 text-right font-semibold">
                    On Hand
                  </th>
                  <th scope="col" className="py-3 px-3 text-right font-semibold">
                    Avg Sales/d
                  </th>
                  <th scope="col" className="py-3 px-3 text-right font-semibold">
                    Cover
                  </th>
                  <th scope="col" className="py-3 px-3 text-right font-semibold">
                    Price
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Expiry Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DBC0]">
                {rows.map(({ sku, avg, onHand, cover, fefoBatches, status }) => {
                  const isExpanded = Boolean(expandedIds[sku.id]);
                  return (
                    <React.Fragment key={sku.id}>
                      <tr className="hover:bg-[#EFE6C9]/45 transition-colors duration-150">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => toggleRow(sku.id)}
                            aria-expanded={isExpanded}
                            aria-controls={`batches-${sku.id}`}
                            className="flex items-center gap-2 text-left font-medium text-[#263522] hover:text-[#1F6E5A] cursor-pointer focus:outline-none focus-visible:underline"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 shrink-0 text-[#1F6E5A]" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="w-4 h-4 shrink-0 text-[#64785E]" aria-hidden="true" />
                            )}
                            <span>
                              <span className="block">{sku.name}</span>
                              <span className="text-xs font-normal text-[#64785E] tabular-nums">
                                {sku.id} · {fefoBatches.length} active batch
                                {fefoBatches.length === 1 ? '' : 'es'}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td className="py-3 px-3 text-xs font-medium text-[#4A5E44]">
                          {categoryLabel(sku.category)}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-[#263522] tabular-nums">
                          {onHand}
                        </td>
                        <td className="py-3 px-3 text-right text-[#3B5235] tabular-nums">
                          {avg.toFixed(1)}
                        </td>
                        <td className="py-3 px-3 text-right text-[#3B5235] tabular-nums">
                          {Number.isFinite(cover) ? `${cover.toFixed(1)}d` : '∞'}
                        </td>
                        <td className="py-3 px-3 text-right text-[#3B5235] tabular-nums">
                          {formatCurrency(sku.unitPrice, storeProfile.currencyCode)}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={status} />
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr id={`batches-${sku.id}`} className="bg-[#EFE6C9]/45">
                          <td colSpan={7} className="px-4 sm:px-8 py-3">
                            {fefoBatches.length === 0 ? (
                              <div className="text-xs text-[#B83B24] font-medium py-1">
                                Stocked out — 0 active units on shelf. Check Reorder tab.
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#4A5E44]">
                                  FEFO Picking Order (Earliest Expiry First)
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                  {fefoBatches.map((batch, idx) => {
                                    const risk = expiryRisk(batch, avg, currentDate);
                                    return (
                                      <div
                                        key={batch.batchId}
                                        className={`p-3 rounded-[2px] border bg-[#FAF6E8] flex flex-col justify-between gap-2 ${
                                          idx === 0
                                            ? 'border-[#263522] border-l-4 border-l-[#E5AE32]'
                                            : 'border-[#D4C9A8]'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-xs font-semibold text-[#263522] tabular-nums">
                                            {batch.batchId}
                                          </span>
                                          {idx === 0 && <SellFirstBadge />}
                                        </div>
                                        <div className="flex items-center justify-between text-xs text-[#3B5235] tabular-nums">
                                          <span>
                                            Qty: <strong className="text-[#263522]">{batch.qty}</strong>
                                          </span>
                                          <span>Exp: {formatDateShort(batch.expiryDate)}</span>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E4DBC0]">
                                          <StatusBadge status={risk.status} daysLeft={risk.daysLeft} />
                                          <span className="text-[11px] text-[#4A5E44] tabular-nums">
                                            Risk {risk.score}/100
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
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
