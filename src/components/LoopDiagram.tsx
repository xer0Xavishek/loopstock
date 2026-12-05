import {
  ArrowRight,
  BarChart3,
  ClipboardCheck,
  HeartHandshake,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Trash2,
} from 'lucide-react';

const LOOP_STEPS = [
  {
    num: '01',
    title: 'Count',
    detail: 'Track expiry by batch, not blind total stock.',
    Icon: ClipboardCheck,
  },
  {
    num: '02',
    title: 'Forecast',
    detail: 'Rolling 30-day demand & variability per SKU.',
    Icon: BarChart3,
  },
  {
    num: '03',
    title: 'Reorder',
    detail: 'Safety stock adjusted live for late suppliers.',
    Icon: ShoppingCart,
  },
  {
    num: '04',
    title: 'Sell (FEFO)',
    detail: 'Oldest valid batch flagged "Sell this first".',
    Icon: Sparkles,
  },
  {
    num: '05',
    title: 'Rescue',
    detail: 'Markdown, bundle, or donate before write-off.',
    Icon: HeartHandshake,
  },
  {
    num: '06',
    title: 'Learn',
    detail: 'Waste and rescues sharpen tomorrow’s order.',
    Icon: RefreshCw,
  },
];

/**
 * Contrasts the broken one-way retail line with Loopstock's 6-step closed loop.
 */
export function LoopDiagram() {
  return (
    <div className="space-y-4">
      {/* Broken linear flow */}
      <div className="shell-dark">
        <div className="surface-dark-glass p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-l-4 border-l-[#C2452D]">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#E88A77]">
              Status Quo · Broken Linear Chain
            </span>
            <p className="text-sm text-[#EAE2C6] mt-0.5">
              Most neighborhood shops order by gut, sell newest stock first, and discover expiry too late.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#F6EED3] shrink-0">
            <span className="px-2.5 py-1 rounded-[2px] bg-[#263522] border border-[#3E5438]">
              Buy
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#8FA882]" aria-hidden="true" />
            <span className="px-2.5 py-1 rounded-[2px] bg-[#263522] border border-[#3E5438]">
              Sell Wrong Batch
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#8FA882]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[#C2452D]/25 border border-[#C2452D] text-[#FFD4CA]">
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              Waste
            </span>
          </div>
        </div>
      </div>

      {/* Closed loop 6 steps */}
      <div className="shell-light">
        <div className="surface-glass p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[#D8CEB0]">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#1F6E5A]">
                Closed-Loop Operating System
              </span>
              <h3 className="text-lg font-semibold text-[#263522] mt-0.5">
                Every unit gets a second loop
              </h3>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-[2px] bg-[#263522] text-[#E5AE32]">
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              UN SDG Target 12.5
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {LOOP_STEPS.map(({ num, title, detail, Icon }) => (
              <div
                key={num}
                className="p-3.5 rounded-[2px] bg-[#EFE6C9]/65 border border-[#D4C9A8] border-t-2 border-t-[#7AA17D] hover:border-[#1F6E5A] transition-colors duration-150"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#1F6E5A] tabular-nums">
                    STEP {num}
                  </span>
                  <Icon className="w-4 h-4 text-[#263522]" strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div className="text-sm font-semibold text-[#263522]">{title}</div>
                <p className="text-xs text-[#4A5E44] mt-1 leading-relaxed">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
