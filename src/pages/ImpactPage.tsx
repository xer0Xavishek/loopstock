import { useMemo } from 'react';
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
import { Award, Cloud, Coins, Info, Leaf, Trash2 } from 'lucide-react';
import { useLoopstock } from '../context/LoopstockContext';
import { CO2E_PER_KG } from '../lib/inventory';
import { formatCurrency, formatDateShort, formatKg } from '../lib/format';
import { EmptyState } from '../components/EmptyState';

export function ImpactPage() {
  const { state } = useLoopstock();
  const { rescueEvents, wasteEvents, impactHistory, currentDate, storeProfile } = state;

  const stats = useMemo(() => {
    const currentMonthKey = currentDate.slice(0, 7);

    const priorKgSaved = impactHistory.reduce((s, m) => s + m.kgSaved, 0);
    const priorMoney = impactHistory.reduce((s, m) => s + m.moneyRecovered, 0);
    const priorCo2 = impactHistory.reduce((s, m) => s + m.co2eAvoidedKg, 0);
    const priorWasted = impactHistory.reduce((s, m) => s + m.kgWasted, 0);

    const liveKgSaved = rescueEvents.reduce((s, e) => s + e.kgSaved, 0);
    const liveMoney = rescueEvents.reduce((s, e) => s + e.moneyRecovered, 0);
    const liveCo2 = rescueEvents.reduce((s, e) => s + e.co2eAvoidedKg, 0);
    const liveWasted = wasteEvents.reduce((s, w) => s + w.kgWasted, 0);

    const mtdKgSaved = rescueEvents
      .filter((e) => e.date.startsWith(currentMonthKey))
      .reduce((s, e) => s + e.kgSaved, 0);
    const mtdKgWasted = wasteEvents
      .filter((w) => w.date.startsWith(currentMonthKey))
      .reduce((s, w) => s + w.kgWasted, 0);

    const totalKgSaved = priorKgSaved + liveKgSaved;
    const totalMoney = priorMoney + liveMoney;
    const totalCo2 = priorCo2 + liveCo2;
    const totalWasted = priorWasted + liveWasted;
    const loopEfficiencyPct =
      totalKgSaved + totalWasted > 0
        ? Math.round((totalKgSaved / (totalKgSaved + totalWasted)) * 100)
        : 100;

    const monthlyChart = [
      ...impactHistory.map((m) => ({
        label: m.label,
        kgSaved: Number(m.kgSaved.toFixed(1)),
        kgWasted: Number(m.kgWasted.toFixed(1)),
        moneyRecovered: Math.round(m.moneyRecovered),
      })),
      {
        label: 'Dec (Live)',
        kgSaved: Number(mtdKgSaved.toFixed(1)),
        kgWasted: Number(mtdKgWasted.toFixed(1)),
        moneyRecovered: Math.round(liveMoney),
      },
    ];

    return {
      totalKgSaved,
      totalMoney,
      totalCo2,
      totalWasted,
      mtdKgSaved,
      loopEfficiencyPct,
      monthlyChart,
    };
  }, [rescueEvents, wasteEvents, impactHistory, currentDate]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D4C9A8]">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-[#1F6E5A]">
            05 / Verified UN SDG Target 12.5 Impact
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#263522] mt-0.5">
            Closed-Loop Impact Ledger
          </h1>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[2px] bg-[#263522] text-[#E5AE32] text-xs font-semibold tabular-nums">
          <Award className="w-4 h-4" aria-hidden="true" />
          <span>North Star (Dec MTD): {formatKg(stats.mtdKgSaved)} rescued</span>
        </div>
      </div>

      {/* Primary Impact KPIs */}
      <section aria-label="Cumulative impact metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="shell-light">
          <div className="surface-glass p-4 h-full border-t-2 border-t-[#1F6E5A]">
            <div className="flex items-center justify-between text-xs font-medium text-[#4A5E44]">
              <span>Total Stock Saved</span>
              <Leaf className="w-4 h-4 text-[#1F6E5A]" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <div className="text-2xl font-semibold text-[#263522] mt-2 tabular-nums">
              {formatKg(stats.totalKgSaved)}
            </div>
            <div className="text-xs text-[#4A5E44] mt-1 tabular-nums">
              {formatKg(stats.mtdKgSaved)} saved this month
            </div>
          </div>
        </div>

        <div className="shell-light">
          <div className="surface-glass p-4 h-full border-t-2 border-t-[#E5AE32]">
            <div className="flex items-center justify-between text-xs font-medium text-[#9A6708]">
              <span>Money Recovered</span>
              <Coins className="w-4 h-4 text-[#B47B0E]" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <div className="text-2xl font-semibold text-[#263522] mt-2 tabular-nums">
              {formatCurrency(stats.totalMoney, storeProfile.currencyCode)}
            </div>
            <div className="text-xs text-[#4A5E44] mt-1">
              From markdowns &amp; value bundles
            </div>
          </div>
        </div>

        <div className="shell-light">
          <div className="surface-glass p-4 h-full border-t-2 border-t-[#7AA17D]">
            <div className="flex items-center justify-between text-xs font-medium text-[#175445]">
              <span>CO₂e Avoided</span>
              <Cloud className="w-4 h-4 text-[#1F6E5A]" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <div className="text-2xl font-semibold text-[#263522] mt-2 tabular-nums">
              {stats.totalCo2.toFixed(1)} kg CO₂e
            </div>
            <div className="text-xs text-[#4A5E44] mt-1 tabular-nums">
              Factor: {CO2E_PER_KG} kg CO₂e / kg stock
            </div>
          </div>
        </div>

        <div className="shell-light">
          <div className="surface-glass p-4 h-full border-t-2 border-t-[#263522]">
            <div className="flex items-center justify-between text-xs font-medium text-[#263522]">
              <span>Loop Efficiency</span>
              <Trash2 className="w-4 h-4 text-[#C2452D]" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <div className="text-2xl font-semibold text-[#263522] mt-2 tabular-nums">
              {stats.loopEfficiencyPct}%
            </div>
            <div className="text-xs text-[#4A5E44] mt-1 tabular-nums">
              vs. {formatKg(stats.totalWasted)} expired write-offs
            </div>
          </div>
        </div>
      </section>

      {/* Monthly Impact Chart */}
      <section aria-label="Monthly rescued versus wasted stock" className="shell-light">
        <div className="surface-glass p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#1F6E5A]">
                6-Month Loop Trajectory
              </span>
              <h2 className="text-base sm:text-lg font-semibold text-[#263522]">
                Monthly Kilograms Saved vs. Expired Write-Offs
              </h2>
            </div>
            <span className="text-xs text-[#4A5E44]">
              Prior months seeded · Dec updates live with every rescue &amp; day step
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.monthlyChart}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#D8CEB0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#263522', fontSize: 12 }}
                  axisLine={{ stroke: '#D4C9A8' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#4A5E44', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  unit=" kg"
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
                  dataKey="kgSaved"
                  name="Stock Saved (kg)"
                  fill="#1F6E5A"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="kgWasted"
                  name="Expired Waste (kg)"
                  fill="#C2452D"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-3 border-t border-[#D8CEB0] flex items-start gap-2 text-xs text-[#4A5E44]">
            <Info className="w-4 h-4 text-[#1F6E5A] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong>Methodology footnote:</strong> CO₂e avoided is modeled as{' '}
              <code>kg saved × {CO2E_PER_KG}</code> kg CO₂e per kilogram of packaged FMCG goods
              diverted from disposal (embodied packaging &amp; material lifecycle benchmark).
              Donations to community/NGO hygiene drives count full saved weight and CO₂e avoided
              with ৳0 direct revenue recovered.
            </p>
          </div>
        </div>
      </section>

      {/* Live Rescue & Waste Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="shell-light">
          <div className="surface-glass p-4 sm:p-5 space-y-3 h-full">
            <h2 className="text-base font-semibold text-[#263522]">
              Recent Rescue Actions ({rescueEvents.length})
            </h2>
            {rescueEvents.length === 0 ? (
              <EmptyState
                title="No rescue actions yet this month"
                description="Visit the Rescue tab to markdown, bundle, or donate near-expiry stock."
              />
            ) : (
              <ul className="divide-y divide-[#E4DBC0] text-sm">
                {rescueEvents.slice(0, 8).map((ev) => (
                  <li key={ev.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-[#263522]">
                        {ev.units}× {ev.skuName}
                      </div>
                      <div className="text-xs text-[#64785E] capitalize tabular-nums">
                        {formatDateShort(ev.date)} · {ev.action}{' '}
                        {ev.action !== 'donate'
                          ? `(${Math.round(ev.markdownPct * 100)}% off)`
                          : '(NGO)'}
                      </div>
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <div className="font-semibold text-[#1F6E5A]">{formatKg(ev.kgSaved)}</div>
                      <div className="text-[#4A5E44]">
                        {formatCurrency(ev.moneyRecovered, storeProfile.currencyCode)}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="shell-light">
          <div className="surface-glass p-4 sm:p-5 space-y-3 h-full">
            <h2 className="text-base font-semibold text-[#263522]">
              Expired Write-Off Log ({wasteEvents.length})
            </h2>
            {wasteEvents.length === 0 ? (
              <EmptyState
                title="Zero expired write-offs recorded"
                description="No batches have expired yet in the current simulation run."
              />
            ) : (
              <ul className="divide-y divide-[#E4DBC0] text-sm">
                {wasteEvents.slice(0, 8).map((w) => (
                  <li key={w.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-[#263522]">
                        {w.units}× {w.skuName}
                      </div>
                      <div className="text-xs text-[#64785E] tabular-nums">
                        {formatDateShort(w.date)} · Batch {w.batchId}
                      </div>
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <div className="font-semibold text-[#B83B24]">{formatKg(w.kgWasted)}</div>
                      <div className="text-[#4A5E44]">
                        -{formatCurrency(w.valueLost, storeProfile.currencyCode)} cost
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
