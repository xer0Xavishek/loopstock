import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Barcode,
  CheckCircle2,
  Globe2,
  MessageSquare,
  Store,
  TrendingUp,
} from 'lucide-react';
import { useLoopstock } from '../context/LoopstockContext';
import {
  avgDemand,
  diffDaysISO,
  getOnHand,
  reorderPoint,
  stdDemand,
} from '../lib/inventory';
import { formatCurrency, formatKg } from '../lib/format';
import { LoopDiagram } from '../components/LoopDiagram';
import { LoopWordmark } from '../components/LoopWordmark';

const SCALE_STAGES = [
  {
    phase: 'PHASE 01 · WEDGE (TODAY)',
    title: 'Free Tier (≤ 50 SKUs)',
    metric: '৳0 / month',
    points: [
      'Targets personal care, home care & hygiene shelves in mudi dokans',
      'Zero hardware required — mobile browser + WhatsApp CSV orders',
      'Replaces paper khata with FEFO batch alerts & rescue markdowns',
    ],
  },
  {
    phase: 'PHASE 02 · SAAS EXPANSION',
    title: 'Pro Store & Multi-Outlet',
    metric: '৳1,499 / store / mo',
    points: [
      'Built for 2–10 store neighborhood supershop chains',
      'Automated supplier delay tracking & multi-store stock balancing',
      'Historical waste-to-forecast calibration across outlets',
    ],
  },
  {
    phase: 'PHASE 03 · NETWORK & CSR',
    title: 'Surplus Marketplace & Brands',
    metric: '3–5% recovery fee',
    points: [
      'Take rate applies ONLY when a shop recovers money on surplus',
      'CSR-funded NGO hygiene donation routing & verified SDG 12.5 reports',
      'Distributor sell-through visibility to cut upstream batch write-offs',
    ],
  },
];

const ROADMAP_ITEMS = [
  {
    title: 'Hyperlocal Surplus Marketplace',
    detail: 'Publish 1-click markdown & bundle packs directly to nearby shoppers.',
    Icon: Store,
  },
  {
    title: 'Barcode & Expiry OCR Scan',
    detail: 'Phone camera batch intake with batch-date verification at receiving.',
    Icon: Barcode,
  },
  {
    title: 'Bangla WhatsApp & SMS Alerts',
    detail: 'Morning FEFO picking list & supplier POs for low-tech storekeepers.',
    Icon: MessageSquare,
  },
];

export function LandingPage() {
  const { state } = useLoopstock();
  const { skus, currentDate, serviceLevel, globalLeadTimeDays, rescueEvents, storeProfile } = state;

  const expiring7dCount = skus.reduce((count, sku) => {
    return (
      count +
      sku.batches.filter((b) => {
        if (b.qty <= 0) return false;
        const left = diffDaysISO(b.expiryDate, currentDate);
        return left >= 0 && left <= 7;
      }).length
    );
  }, 0);

  const stockoutRiskCount = skus.filter((sku) => {
    const avg = avgDemand(sku.dailySales);
    const std = stdDemand(sku.dailySales);
    const lead = globalLeadTimeDays ?? sku.supplierLeadTimeDays;
    return getOnHand(sku.batches) <= reorderPoint(avg, std, lead, serviceLevel);
  }).length;

  const mtdRescuedKg = rescueEvents.reduce((sum, e) => sum + e.kgSaved, 0);
  const mtdRecovered = rescueEvents.reduce((sum, e) => sum + e.moneyRecovered, 0);

  return (
    <div className="space-y-14">
      {/* Atmospheric Dark Forest Hero (Ares Infra composition + Lean Canvas Slide 1 palette) */}
      <section className="relative overflow-hidden bg-[#263522] text-[#F6EED3] border-b border-[#3B5235] bg-infra-grid">
        {/* Radial ambient glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 w-96 h-96 rounded-full bg-[#1F6E5A]/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-20 w-80 h-80 rounded-full bg-[#E5AE32]/12 blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6 animate-loop-reveal">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[2px] bg-[#1B2718] border border-[#3E5638] text-xs font-medium tracking-wide text-[#E5AE32]">
                <Globe2 className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>UN SDG Target 12.5 · Non-Consumable FMCG Waste Reduction</span>
              </div>

              <div className="space-y-3">
                <LoopWordmark tone="light" size="lg" />
                <p className="text-lg sm:text-xl font-medium text-[#E5AE32]">
                  Every unit gets a second loop.
                </p>
              </div>

              <h1 className="text-2xl sm:text-4xl font-semibold tracking-[-0.02em] leading-tight text-[#FAF6E8]">
                Closed-loop inventory &amp; expiry rescue for small FMCG retailers.
              </h1>

              <p className="text-sm sm:text-base text-[#D3DEC8] max-w-2xl leading-relaxed">
                Shoppers avoid near-expiry food, yet happily buy discounted soaps, detergents,
                shampoo, and household essentials that retain full utility. Loopstock replaces paper
                notebooks with FEFO batch discipline, lead-time-aware restocking, and one-click
                surplus clearance.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-[2px] bg-[#1F6E5A] hover:bg-[#175445] text-[#F6EED3] border border-[#7AA17D]/60 transition-colors duration-150"
                >
                  <span>Open Store Dashboard</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/rescue"
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-[2px] bg-[#1B2718]/80 hover:bg-[#32452D] text-[#EAE2C6] border border-[#4D6846] transition-colors duration-150"
                >
                  <span>View Rescue Queue</span>
                </Link>
              </div>
            </div>

            {/* Bounded Live Store Preview Card */}
            <div className="lg:col-span-5 animate-loop-reveal">
              <div className="shell-dark">
                <div className="surface-dark-glass p-5 sm:p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-[#3B5235] pb-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-widest text-[#8FA882]">
                        Live Prototype Snapshot
                      </div>
                      <div className="text-base font-semibold text-[#FAF6E8] mt-0.5">
                        {storeProfile.storeName}
                      </div>
                    </div>
                    <span className="px-2 py-1 text-[11px] font-medium rounded-[2px] bg-[#1F6E5A]/40 border border-[#7AA17D]/50 text-[#FAF6E8]">
                      {storeProfile.tier}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 tabular-nums">
                    <div className="p-3 rounded-[2px] bg-[#1B2718] border border-[#3B5235]">
                      <div className="text-[11px] uppercase tracking-wider text-[#9BB291]">
                        Tracked Catalog
                      </div>
                      <div className="text-2xl font-semibold text-[#FAF6E8] mt-1">
                        {skus.length} SKUs
                      </div>
                      <div className="text-[11px] text-[#7AA17D] mt-0.5">
                        Personal · Home · Hygiene · Utility
                      </div>
                    </div>

                    <div className="p-3 rounded-[2px] bg-[#1B2718] border border-[#C2452D]/60">
                      <div className="text-[11px] uppercase tracking-wider text-[#E88A77]">
                        Expiring ≤ 7d
                      </div>
                      <div className="text-2xl font-semibold text-[#FAF6E8] mt-1">
                        {expiring7dCount} batches
                      </div>
                      <div className="text-[11px] text-[#E88A77] mt-0.5">
                        Ready for 1-click rescue
                      </div>
                    </div>

                    <div className="p-3 rounded-[2px] bg-[#1B2718] border border-[#E5AE32]/50">
                      <div className="text-[11px] uppercase tracking-wider text-[#E5AE32]">
                        Stockout Risk
                      </div>
                      <div className="text-2xl font-semibold text-[#FAF6E8] mt-1">
                        {stockoutRiskCount} SKUs
                      </div>
                      <div className="text-[11px] text-[#D7E2CE] mt-0.5">
                        Below safety-stock ROP
                      </div>
                    </div>

                    <div className="p-3 rounded-[2px] bg-[#1B2718] border border-[#1F6E5A]">
                      <div className="text-[11px] uppercase tracking-wider text-[#7AA17D]">
                        Saved MTD
                      </div>
                      <div className="text-2xl font-semibold text-[#FAF6E8] mt-1">
                        {formatKg(mtdRescuedKg)}
                      </div>
                      <div className="text-[11px] text-[#E5AE32] mt-0.5">
                        {formatCurrency(mtdRecovered, storeProfile.currencyCode)} recovered
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-[#C8D6BE] flex items-center gap-2 pt-1">
                    <CheckCircle2 className="w-4 h-4 text-[#7AA17D] shrink-0" aria-hidden="true" />
                    <span>
                      Use <strong className="text-[#FAF6E8]">Simulate next day</strong> in the top bar
                      to watch FEFO sales, expiries, deliveries, and forecasts update live.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 01 / Closed Loop Diagram */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#1F6E5A]">
              01 / How Loopstock Works
            </span>
            <h2 className="text-2xl font-semibold text-[#263522] mt-1">
              From linear shelf write-offs to one self-correcting loop
            </h2>
          </div>
        </div>
        <LoopDiagram />
      </section>

      {/* 02 / YC Wedge -> Platform Scalability */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#1F6E5A]">
              02 / Sustainable Business Model &amp; Scale
            </span>
            <h2 className="text-2xl font-semibold text-[#263522] mt-1">
              Start free with 50 SKUs. Monetize recovery, not upfront lock-in.
            </h2>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5E44]">
            <TrendingUp className="w-4 h-4 text-[#1F6E5A]" aria-hidden="true" />
            <span>North Star: kg rescued per store / month</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SCALE_STAGES.map((stage, idx) => (
            <div key={stage.phase} className="shell-light">
              <div
                className={`surface-glass p-5 h-full flex flex-col justify-between border-t-4 ${
                  idx === 0
                    ? 'border-t-[#1F6E5A]'
                    : idx === 1
                      ? 'border-t-[#E5AE32]'
                      : 'border-t-[#C2452D]'
                }`}
              >
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-[#4A5E44]">
                    {stage.phase}
                  </span>
                  <div className="flex items-baseline justify-between gap-2 mt-1.5 pb-3 border-b border-[#D8CEB0]">
                    <h3 className="text-base font-semibold text-[#263522]">{stage.title}</h3>
                    <span className="text-xs font-semibold text-[#1F6E5A] tabular-nums shrink-0">
                      {stage.metric}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-2 text-xs sm:text-sm text-[#3B5235]">
                    {stage.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <CheckCircle2
                          className="w-4 h-4 text-[#1F6E5A] shrink-0 mt-0.5"
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 03 / Roadmap Closing Card */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-4">
        <div className="shell-dark">
          <div className="bg-[#263522] text-[#F6EED3] p-6 sm:p-8 rounded-[1.5px]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#3B5235]">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-widest text-[#E5AE32]">
                  03 / Next Phase Roadmap
                </span>
                <h2 className="text-xl sm:text-2xl font-semibold mt-1">
                  Built to reach every neighborhood shop in Bangladesh
                </h2>
              </div>
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide rounded-[2px] bg-[#E5AE32] hover:bg-[#D49D22] text-[#1B2718] transition-colors duration-150 shrink-0"
              >
                <span>Launch Morning View</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-5">
              {ROADMAP_ITEMS.map(({ title, detail, Icon }) => (
                <div
                  key={title}
                  className="p-4 rounded-[2px] bg-[#1B2718]/90 border border-[#3B5235]"
                >
                  <Icon className="w-5 h-5 text-[#E5AE32] mb-2" strokeWidth={1.5} aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#FAF6E8]">{title}</h3>
                  <p className="text-xs text-[#C8D6BE] mt-1 leading-relaxed">{detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
