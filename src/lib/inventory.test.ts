import { describe, expect, it } from 'vitest';
import {
  addDaysISO,
  avgDemand,
  BUNDLE_MARKDOWN_PCT,
  calculateImpact,
  CO2E_PER_KG,
  daysOfCover,
  diffDaysISO,
  expiryRisk,
  getOnHand,
  getOnOrderForSku,
  getSkuExpiryStatus,
  orderQty,
  parseISODateUTC,
  reorderPoint,
  REVIEW_PERIOD_DAYS,
  safetyStock,
  SERVICE_LEVEL_Z,
  sortFEFO,
  stdDemand,
  suggestRescue,
} from './inventory';
import type { Batch, PendingOrder, SKU } from '../types/inventory';

describe('date helpers', () => {
  it('parses, adds, and diffs ISO dates deterministically in UTC', () => {
    expect(parseISODateUTC('2026-12-05')).toBe(Date.UTC(2026, 11, 5));
    expect(addDaysISO('2026-12-05', 5)).toBe('2026-12-10');
    expect(addDaysISO('2026-12-05', -2)).toBe('2026-12-03');
    expect(diffDaysISO('2026-12-08', '2026-12-05')).toBe(3);
    expect(diffDaysISO('2026-12-03', '2026-12-05')).toBe(-2);
  });
});

describe('demand & replenishment math', () => {
  it('computes avgDemand and handles empty arrays', () => {
    expect(avgDemand([])).toBe(0);
    expect(avgDemand([0, 0, 0])).toBe(0);
    expect(avgDemand([4, 6, 8])).toBe(6);
  });

  it('computes sample stdDemand and handles edge cases', () => {
    expect(stdDemand([])).toBe(0);
    expect(stdDemand([5])).toBe(0);
    expect(stdDemand([4, 4, 4, 4])).toBe(0);
    expect(stdDemand([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
  });

  it('computes safetyStock using service-level z-scores', () => {
    expect(SERVICE_LEVEL_Z[90]).toBe(1.28);
    expect(SERVICE_LEVEL_Z[95]).toBe(1.65);
    expect(SERVICE_LEVEL_Z[99]).toBe(2.33);

    expect(safetyStock(2, 4, 90)).toBeCloseTo(1.28 * 2 * 2, 5);
    expect(safetyStock(2, 4, 95)).toBeCloseTo(1.65 * 2 * 2, 5);
    expect(safetyStock(2, 4, 99)).toBeCloseTo(2.33 * 2 * 2, 5);
    expect(safetyStock(0, 5, 95)).toBe(0);
    expect(safetyStock(3, 0, 99)).toBe(0);
  });

  it('computes reorderPoint and orderQty with reviewPeriod = 7 days', () => {
    expect(REVIEW_PERIOD_DAYS).toBe(7);
    const rop = reorderPoint(5, 2, 4, 95); // 20 + 6.6 = 26.6
    expect(rop).toBeCloseTo(26.6, 5);

    // Target = 26.6 + 5 * 7 = 61.6; onHand = 20, onOrder = 10 -> ceil(31.6) = 32
    expect(
      orderQty({
        reorderPoint: rop,
        avgDailyDemand: 5,
        onHand: 20,
        onOrder: 10,
      }),
    ).toBe(32);

    // Already over-stocked -> 0
    expect(
      orderQty({
        reorderPoint: rop,
        avgDailyDemand: 5,
        onHand: 70,
        onOrder: 0,
      }),
    ).toBe(0);

    // Zero demand -> 0
    expect(
      orderQty({
        reorderPoint: 0,
        avgDailyDemand: 0,
        onHand: 0,
        onOrder: 0,
      }),
    ).toBe(0);
  });

  it('computes daysOfCover including zero demand and zero stock', () => {
    expect(daysOfCover(0, 5)).toBe(0);
    expect(daysOfCover(0, 0)).toBe(0);
    expect(daysOfCover(10, 0)).toBe(Infinity);
    expect(daysOfCover(15, 3)).toBe(5);
  });
});

describe('FEFO sorting & expiry risk', () => {
  it('sorts batches earliest expiry first and breaks ties by larger qty', () => {
    const batches: Batch[] = [
      { batchId: 'B3', qty: 5, expiryDate: '2026-12-10' },
      { batchId: 'B1', qty: 10, expiryDate: '2026-12-08' },
      { batchId: 'B2', qty: 20, expiryDate: '2026-12-08' },
    ];
    const sorted = sortFEFO(batches);
    expect(sorted.map((b) => b.batchId)).toEqual(['B2', 'B1', 'B3']);
    // Original array remains unmutated
    expect(batches[0].batchId).toBe('B3');
    expect(sortFEFO([])).toEqual([]);
  });

  it('scores expiryRisk into red, amber, and green bands', () => {
    const today = '2026-12-05';

    // Empty batch
    expect(expiryRisk({ batchId: 'E0', qty: 0, expiryDate: '2026-12-05' }, 4, today)).toMatchObject({
      score: 0,
      status: 'green',
      unsellable: false,
    });

    // Expired batch
    expect(expiryRisk({ batchId: 'EXP', qty: 5, expiryDate: '2026-12-04' }, 4, today)).toMatchObject({
      score: 100,
      status: 'red',
      daysLeft: -1,
      unsellable: true,
    });

    // Red by daysLeft <= 2 even if sellable
    const twoDay = expiryRisk({ batchId: 'R2', qty: 4, expiryDate: '2026-12-07' }, 4, today);
    expect(twoDay.status).toBe('red');
    expect(twoDay.score).toBeGreaterThanOrEqual(70);

    // Red because unsellable before expiry despite 5 days left
    const unsellable5d = expiryRisk({ batchId: 'U5', qty: 25, expiryDate: '2026-12-10' }, 3, today);
    expect(unsellable5d.status).toBe('red');
    expect(unsellable5d.unsellable).toBe(true);
    expect(unsellable5d.surplusQty).toBe(10);

    // Zero demand marks active batch unsellable -> red
    const zeroDemand = expiryRisk({ batchId: 'Z1', qty: 10, expiryDate: '2026-12-20' }, 0, today);
    expect(zeroDemand.status).toBe('red');
    expect(zeroDemand.unsellable).toBe(true);

    // Amber (3-7 days left and sellable)
    const amber = expiryRisk({ batchId: 'A4', qty: 10, expiryDate: '2026-12-09' }, 4, today);
    expect(amber.status).toBe('amber');
    expect(amber.score).toBeGreaterThanOrEqual(35);
    expect(amber.score).toBeLessThanOrEqual(69);

    // Green (8+ days left and sellable)
    const green = expiryRisk({ batchId: 'G12', qty: 10, expiryDate: '2026-12-17' }, 4, today);
    expect(green.status).toBe('green');
    expect(green.score).toBeLessThan(35);
  });
});

describe('rescue engine & impact calculation', () => {
  const today = '2026-12-05';

  it('returns none when sellable before expiry', () => {
    const s = suggestRescue({ batchId: 'OK', qty: 8, expiryDate: '2026-12-10' }, 3, today);
    expect(s.action).toBe('none');
    expect(s.markdownPct).toBe(0);
  });

  it('suggests donate when daysLeft <= 1', () => {
    const s = suggestRescue({ batchId: 'D1', qty: 10, expiryDate: '2026-12-06' }, 3, today);
    expect(s.action).toBe('donate');
    expect(s.markdownPct).toBe(1);
  });

  it('suggests bundle when surplusQty <= 6 and daysLeft >= 2', () => {
    const s = suggestRescue({ batchId: 'BN', qty: 16, expiryDate: '2026-12-08' }, 4, today); // surplus 4
    expect(s.action).toBe('bundle');
    expect(s.markdownPct).toBe(BUNDLE_MARKDOWN_PCT);
  });

  it('suggests 50%, 30%, and 20% markdowns by daysLeft for larger surpluses', () => {
    const m50 = suggestRescue({ batchId: 'M50', qty: 20, expiryDate: '2026-12-07' }, 4, today); // 2d, surplus 12
    expect(m50.action).toBe('markdown');
    expect(m50.markdownPct).toBe(0.5);

    const m30 = suggestRescue({ batchId: 'M30', qty: 22, expiryDate: '2026-12-08' }, 4, today); // 3d, surplus 10
    expect(m30.action).toBe('markdown');
    expect(m30.markdownPct).toBe(0.3);

    const m20 = suggestRescue({ batchId: 'M20', qty: 28, expiryDate: '2026-12-10' }, 4, today); // 5d, surplus 8
    expect(m20.action).toBe('markdown');
    expect(m20.markdownPct).toBe(0.2);
  });

  it('computes impact metrics accurately for markdown, bundle, and donate', () => {
    expect(CO2E_PER_KG).toBe(2.5);

    const md = calculateImpact({
      units: 10,
      unitWeightKg: 0.5,
      unitPrice: 120,
      action: 'markdown',
      markdownPct: 0.3,
    });
    expect(md).toEqual({
      kgSaved: 5,
      moneyRecovered: 840,
      co2eAvoidedKg: 12.5,
    });

    const dn = calculateImpact({
      units: 10,
      unitWeightKg: 0.5,
      unitPrice: 120,
      action: 'donate',
      markdownPct: 1,
    });
    expect(dn).toEqual({
      kgSaved: 5,
      moneyRecovered: 0,
      co2eAvoidedKg: 12.5,
    });
  });

  it('computes SKU onHand, onOrder, and worst expiry status', () => {
    const sku: SKU = {
      id: 'S-1',
      name: 'Test Dishwashing Liquid',
      category: 'home-care',
      unitCost: 85,
      unitPrice: 130,
      unitWeightKg: 0.5,
      supplierLeadTimeDays: 2,
      dailySales: [4, 4, 4],
      batches: [
        { batchId: 'B1', qty: 5, expiryDate: '2026-12-10' }, // amber (5d, sellable)
        { batchId: 'B2', qty: 10, expiryDate: '2026-12-20' }, // green
      ],
    };
    const orders: PendingOrder[] = [
      {
        orderId: 'O1',
        skuId: 'S-1',
        skuName: 'Test Dishwashing Liquid',
        category: 'home-care',
        qty: 12,
        orderedDate: '2026-12-05',
        arrivalDate: '2026-12-07',
        leadTimeDays: 2,
      },
    ];
    expect(getOnHand(sku.batches)).toBe(15);
    expect(getOnOrderForSku(orders, 'S-1')).toBe(12);
    expect(getSkuExpiryStatus(sku, '2026-12-05')).toBe('amber');
  });
});
