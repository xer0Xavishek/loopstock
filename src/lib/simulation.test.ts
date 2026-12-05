import { describe, expect, it } from 'vitest';
import rawMock from '../data/mock.json';
import {
  avgDemand,
  diffDaysISO,
  getOnHand,
  reorderPoint,
  stdDemand,
  suggestRescue,
} from './inventory';
import {
  buildReorderCsv,
  createInitialState,
  placeOrderInState,
  rescueBatchInState,
  simulateNextDay,
} from './simulation';
import type { MockDataset } from '../types/inventory';

const dataset = rawMock as MockDataset;

describe('deterministic non-consumable mock dataset invariants', () => {
  it('contains 30 SKUs across personal-care, home-care, hygiene, and household with valid batches', () => {
    expect(dataset.skus).toHaveLength(30);
    const categories = new Set(dataset.skus.map((s) => s.category));
    expect(categories).toEqual(new Set(['personal-care', 'home-care', 'hygiene', 'household']));

    for (const sku of dataset.skus) {
      expect(sku.dailySales).toHaveLength(30);
      expect(sku.batches.length).toBeGreaterThanOrEqual(1);
      expect(sku.batches.length).toBeLessThanOrEqual(3);
      expect(sku.supplierLeadTimeDays).toBeGreaterThanOrEqual(1);
      expect(sku.supplierLeadTimeDays).toBeLessThanOrEqual(7);
    }
  });

  it('seeds ~8 batches expiring within 7 days and ~4 SKUs at stockout risk on Day 0', () => {
    const start = dataset.simulationStartDate;
    const expiringSoon = dataset.skus.flatMap((sku) =>
      sku.batches.filter((b) => {
        const left = diffDaysISO(b.expiryDate, start);
        return left >= 0 && left <= 7;
      }),
    );
    expect(expiringSoon.length).toBeGreaterThanOrEqual(8);

    const stockoutRisks = dataset.skus.filter((sku) => {
      const avg = avgDemand(sku.dailySales);
      const std = stdDemand(sku.dailySales);
      const rop = reorderPoint(avg, std, sku.supplierLeadTimeDays, 95);
      return getOnHand(sku.batches) <= rop;
    });
    expect(stockoutRisks.length).toBeGreaterThanOrEqual(4);
  });
});

describe('multi-day simulation & rescue state transitions', () => {
  it('simulating 5 days updates date, stock, deliveries, and emits toast summaries', () => {
    let state = createInitialState(dataset);
    const initialStockSum = state.skus.reduce((s, k) => s + getOnHand(k.batches), 0);

    for (let i = 0; i < 5; i++) {
      state = simulateNextDay(state);
    }

    expect(state.simulationDay).toBe(5);
    expect(state.currentDate).toBe('2026-12-10');
    expect(state.lastToast?.dayNumber).toBe(5);
    // Pre-seeded 3 orders arriving on days 1, 2, 4 should all be delivered by day 5
    expect(state.pendingOrders).toHaveLength(0);

    const finalStockSum = state.skus.reduce((s, k) => s + getOnHand(k.batches), 0);
    expect(finalStockSum).not.toBe(initialStockSum);
  });

  it('rescuing Herbal Face Wash removes the batch and increments rescueEvents immediately', () => {
    const initial = createInitialState(dataset);
    const faceWash = initial.skus.find((s) => s.id === 'PRC-001')!;
    const batch = faceWash.batches[0];
    const suggestion = suggestRescue(batch, avgDemand(faceWash.dailySales), initial.currentDate);
    expect(suggestion.action).toBe('markdown');
    expect(suggestion.markdownPct).toBe(0.3);

    const next = rescueBatchInState(initial, faceWash.id, batch.batchId);
    expect(next.rescueEvents.length).toBe(initial.rescueEvents.length + 1);
    const updatedFaceWash = next.skus.find((s) => s.id === 'PRC-001')!;
    expect(updatedFaceWash.batches.some((b) => b.batchId === batch.batchId)).toBe(false);
  });

  it('places orders and exports RFC-4180 CSV with exact columns', () => {
    let state = createInitialState(dataset);
    state = placeOrderInState(state, 'HHD-005', 25, 7);
    expect(state.pendingOrders.some((o) => o.skuId === 'HHD-005' && o.qty === 25)).toBe(true);

    const csv = buildReorderCsv([
      { skuId: 'PRC-005', name: 'Hand Sanitizer Gel 200ml', qty: 32, leadTimeDays: 3 },
      { skuId: 'HYG-002', name: 'Wipes, Antibacterial (40s)', qty: 18, leadTimeDays: 5 },
    ]);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('sku,name,qty,supplier lead time');
    expect(lines[1]).toBe('PRC-005,Hand Sanitizer Gel 200ml,32,3');
    expect(lines[2]).toBe('HYG-002,"Wipes, Antibacterial (40s)",18,5');
  });
});
