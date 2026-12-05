import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Package,
  Sprout,
} from 'lucide-react';
import { useLoopstock } from '../context/LoopstockContext';
import {
  avgDemand,
  diffDaysISO,
  getOnHand,
  reorderPoint,
  REVIEW_PERIOD_DAYS,
  stdDemand,
} from '../lib/inventory';
import { categoryLabel, formatCurrency, formatDateFull, formatKg } from '../lib/format';
import { ExpiryHeatmap } from '../components/ExpiryHeatmap';
import type { Category } from '../types/inventory';

const CATEGORIES: Category[] = ['personal-care', 'home-care', 'hygiene', 'household'];

export function DashboardPage() {
  const { state } = useLoopstock();
  const { skus, currentDate, simulationDay, serviceLevel, globalLeadTimeDays, rescueEvents, storeProfile } =
    state;

  const metrics = useMemo(() => {
    let stockValue = 0;
    let totalUnits = 0;
    let expiringUnits7d = 0;
    let expiringBatches7d = 0;
    let stockoutRiskSkus = 0;

    const categoryMap: Record<Category, { onHand: number; demand7d: number }> = {
      'personal-care': { onHand: 0, demand7d: 0 },
      'home-care': { onHand: 0, demand7d: 0 },
      hygiene: { onHand: 0, demand7d: 0 },
      household: { onHand: 0, demand7d: 0 },
    };

    for (const sku of skus) {
      const onHand = getOnHand(sku.batches);
      const avg = avgDemand(sku.dailySales);
      const std = stdDemand(sku.dailySales);
      const leadTime = globalLeadTimeDays ?? sku.supplierLeadTimeDays;
      const rop = reorderPoint(avg, std, leadTime, serviceLevel);

      totalUnits += onHand;
      stockValue += onHand * sku.unitCost;

      if (onHand <= rop) {
        stockoutRiskSkus += 1;
      }

      categoryMap[sku.category].onHand += onHand;
      categoryMap[sku.category].demand7d += Math.round(avg * REVIEW_PERIOD_DAYS);

      for (const batch of sku.batches) {
        if (batch.qty <= 0) continue;
        const left = diffDaysISO(batch.expiryDate, currentDate);
        if (left >= 0 && left <= 7) {
          expiringUnits7d += batch.qty;
          expiringBatches7d += 1;
        }
      }
    }

    const currentMonthPrefix = currentDate.slice(0, 7);
    const monthRescues = rescueEvents.filter((e) => e.date.startsWith(currentMonthPrefix));
    const stockSavedKg = monthRescues.reduce((sum, e) => sum + e.kgSaved, 0);
    const moneyRecoveredMonth = monthRescues.reduce((sum, e) => sum + e.moneyRecovered, 0);

    const chartData = CATEGORIES.map((cat) => ({
      category: categoryLabel(cat),
      onHand: categoryMap[cat].onHand,
      demand7d: categoryMap[cat].demand7d,
    }));

    return {
      stockValue,
      totalUnits,
      expiringUnits7d,
      expiringBatches7d,
      stockoutRiskSkus,
      stockSavedKg,
      moneyRecoveredMonth,
      chartData,
    };
  }, [skus, currentDate, serviceLevel, globalLeadTimeDays, rescueEvents]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-[#D4C9A8]">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-[#1F6E5A]">
            01 / Morning Triage · Day {simulationDay}
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#263522] mt-0.5">
            Store Morning Dashboard
          </h1>
        </div>
        <div className="text-xs text-[#4A5E44] tabular-nums">
          {storeProfile.storeName} · {formatDateFull(currentDate)}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <section aria-label="Key store indicators" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="shell-light">
          <div className="surface-glass p-4 h-full border-t-2 border-t-[#1F6E5A]">
            <div className="flex items-center justify-between text-xs font-medium text-[#4A5E44]">
              <span>Stock Value (Cost)</span>
              <Package className="w-4 h-4 text-[#1F6E5A]" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <div className="text-2xl font-semibold text-[#263522] mt-2 tabular-nums">
              {formatCurrency(metrics.stockValue, storeProfile.currencyCode)}
            </div>
            <div className="text-xs text-[#4A5E44] mt-1 tabular-nums">
              {metrics.totalUnits.toLocaleString('en-US')} total units across {skus.length} SKUs
            </div>
          </div>
        </div>

        <Link to="/rescue" className="shell-light block group">
          <div className="surface-glass p-4 h-full border-t-2 border-t-[#C2452D] group-hover:bg-[#FAF6E8] transition-colors duration-150">
            <div className="flex items-center justify-between text-xs font-medium text-[#B83B24]">
              <span>Expiring in 7 Days</span>
              <Clock className="w-4 h-4 text-[#C2452D]" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <div className="text-2xl font-semibold text-[#263522] mt-2 tabular-nums">
              {metrics.expiringUnits7d} units
            </div>
            <div className="flex items-center justify-between text-xs text-[#B83B24] mt-1 tabular-nums">
              <span>{metrics.expiringBatches7d} batches in window</span>
              <span className="inline-flex items-center gap-0.5 font-medium">
                Rescue <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
          </div>
        </Link>

        <Link to="/reorder" className="shell-light block group">
          <div className="surface-glass p-4 h-full border-t-2 border-t-[#E5AE32] group-hover:bg-[#FAF6E8] transition-colors duration-150">
            <div className="flex items-center justify-between text-xs font-medium text-[#9A6708]">
              <span>Stockout-Risk SKUs</span>
              <AlertTriangle className="w-4 h-4 text-[#B47B0E]" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <div className="text-2xl font-semibold text-[#263522] mt-2 tabular-nums">
              {metrics.stockoutRiskSkus} SKUs
            </div>
            <div className="flex items-center justify-between text-xs text-[#9A6708] mt-1">
              <span>On-hand ≤ reorder point</span>
              <span className="inline-flex items-center gap-0.5 font-medium">
                Reorder <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
          </div>
        </Link>

        <Link to="/impact" className="shell-light block group">
          <div className="surface-glass p-4 h-full border-t-2 border-t-[#7AA17D] group-hover:bg-[#FAF6E8] transition-colors duration-150">
            <div className="flex items-center justify-between text-xs font-medium text-[#175445]">
              <span>Stock Saved This Month</span>
              <Sprout className="w-4 h-4 text-[#1F6E5A]" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <div className="text-2xl font-semibold text-[#263522] mt-2 tabular-nums">
              {formatKg(metrics.stockSavedKg)}
            </div>
            <div className="flex items-center justify-between text-xs text-[#175445] mt-1 tabular-nums">
              <span>
                {formatCurrency(metrics.moneyRecoveredMonth, storeProfile.currencyCode)} recovered
              </span>
              <span className="inline-flex items-center gap-0.5 font-medium">
                Impact <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
          </div>
        </Link>
      </section>

      {/* Stock vs Demand Bar Chart by Category */}
      <section aria-label="Stock versus 7-day demand by category" className="shell-light">
        <div className="surface-glass p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#1F6E5A]">
                Category Balance
              </span>
              <h2 className="text-base sm:text-lg font-semibold text-[#263522]">
                Current On-Hand Stock vs. 7-Day Projected Demand (Units)
              </h2>
            </div>
            <span className="text-xs text-[#4A5E44]">
              Highlights overstocked slow-movers vs. fast-turning essentials
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.chartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#D8CEB0" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fill: '#263522', fontSize: 12 }}
                  axisLine={{ stroke: '#D4C9A8' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#4A5E44', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAF6E8',
                    borderColor: '#D4C9A8',
                    borderRadius: '2px',
                    fontSize: '12px',
                    color: '#263522',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="onHand"
                  name="On-Hand Stock (units)"
                  fill="#1F6E5A"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="demand7d"
                  name="7-Day Demand (units)"
                  fill="#E5AE32"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 14-Day Expiry Heatmap */}
      <ExpiryHeatmap skus={skus} currentDate={currentDate} />
    </div>
  );
}
