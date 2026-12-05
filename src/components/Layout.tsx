import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  Boxes,
  CalendarDays,
  HeartHandshake,
  LayoutDashboard,
  Play,
  RotateCcw,
  ShoppingBag,
  Sprout,
  X,
} from 'lucide-react';
import { useLoopstock } from '../context/LoopstockContext';
import { formatDateFull } from '../lib/format';
import { LoopWordmark } from './LoopWordmark';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/inventory', label: 'Inventory', Icon: Boxes },
  { to: '/reorder', label: 'Reorder', Icon: ShoppingBag },
  { to: '/rescue', label: 'Rescue', Icon: HeartHandshake },
  { to: '/impact', label: 'Impact', Icon: Sprout },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { state, simulateDay, resetDemo, clearToast } = useLoopstock();
  const { simulationDay, currentDate, lastToast, storeProfile } = state;

  return (
    <div className="min-h-screen flex flex-col bg-[#F3EBD3] bg-infra-grid-light text-[#263522] pb-20 md:pb-0">
      {/* Persistent Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#263522] text-[#F6EED3] border-b border-[#3B5235] shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              aria-label="Loopstock Home"
              className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5AE32] rounded-[2px]"
            >
              <LoopWordmark tone="light" size="sm" />
            </Link>

            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium tracking-wide rounded-[2px] transition-colors duration-150 ${
                      isActive
                        ? 'bg-[#1F6E5A] text-[#F6EED3] border border-[#7AA17D]/50'
                        : 'text-[#C8D6BE] hover:text-[#F6EED3] hover:bg-[#32452D]'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Simulation Controls */}
          <div className="flex items-center gap-2">
            <div
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-[2px] bg-[#1B2718] border border-[#3B5235] text-[#D7E2CE] tabular-nums"
              title={`${storeProfile.storeName} · ${storeProfile.location}`}
            >
              <CalendarDays className="w-3.5 h-3.5 text-[#E5AE32]" strokeWidth={1.5} aria-hidden="true" />
              <span>
                Day {simulationDay} · {formatDateFull(currentDate)}
              </span>
            </div>

            <button
              type="button"
              onClick={simulateDay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[2px] bg-[#1F6E5A] hover:bg-[#175445] text-[#F6EED3] border border-[#7AA17D]/60 transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5AE32]"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Simulate next day</span>
            </button>

            <button
              type="button"
              onClick={resetDemo}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-[2px] bg-[#32452D] hover:bg-[#3E5638] text-[#EAE2C6] border border-[#4D6846] transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5AE32]"
              title="Reset simulation back to Day 0"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span className="hidden sm:inline">Reset demo</span>
            </button>
          </div>
        </div>
      </header>

      {/* Live Toast Feedback */}
      {lastToast && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3 animate-toast-in">
          <div
            role="status"
            aria-live="polite"
            className="rounded-[2px] bg-[#263522] text-[#F6EED3] border border-[#7AA17D]/60 border-l-4 border-l-[#E5AE32] px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm shadow-md"
          >
            {lastToast.message ? (
              <span className="font-medium">{lastToast.message}</span>
            ) : (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                <span className="font-semibold text-[#E5AE32]">
                  Day {lastToast.dayNumber} ({formatDateFull(lastToast.date)})
                </span>
                <span>{lastToast.unitsSold} units sold (FEFO)</span>
                <span>
                  {lastToast.batchesExpired} expired ({lastToast.unitsExpired} units waste)
                </span>
                <span>{lastToast.ordersDelivered} orders delivered</span>
                <span>{lastToast.newAlerts} new alerts</span>
              </div>
            )}
            <button
              type="button"
              onClick={clearToast}
              aria-label="Dismiss notification"
              className="p-1 text-[#C8D6BE] hover:text-[#F6EED3] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full">{children}</main>

      {/* Footer */}
      <footer className="border-t border-[#D4C9A8] bg-[#EFE6C9]/80 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#4A5E44]">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#263522]">Loopstock</span>
            <span>· Every unit gets a second loop.</span>
          </div>
          <div className="flex items-center gap-3">
            <span>{storeProfile.storeName}</span>
            <span>·</span>
            <span>UN SDG Target 12.5</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#263522] border-t border-[#3B5235] grid grid-cols-5 h-16"
      >
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
                isActive ? 'text-[#E5AE32] bg-[#1B2718]' : 'text-[#C8D6BE]'
              }`
            }
          >
            <Icon className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
