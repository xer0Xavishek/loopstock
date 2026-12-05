import {
  addDaysISO,
  avgDemand,
  calculateImpact,
  CATEGORY_SHELF_LIFE_DAYS,
  expiryRisk,
  getOnHand,
  getOnOrderForSku,
  reorderPoint,
  sortFEFO,
  stdDemand,
  suggestRescue,
} from './inventory';
import type {
  Batch,
  LoopstockState,
  MockDataset,
  PendingOrder,
  RescueEvent,
  ServiceLevel,
  SKU,
  WasteEvent,
} from '../types/inventory';

function cloneSkus(skus: readonly SKU[]): SKU[] {
  return skus.map((sku) => ({
    ...sku,
    dailySales: [...sku.dailySales],
    batches: sku.batches.map((b) => ({ ...b })),
  }));
}

/**
 * Counts active operational alerts across the store:
 * red expiry batches + SKUs at or below reorder point without sufficient in-transit cover.
 */
export function countStoreAlerts(
  skus: readonly SKU[],
  pendingOrders: readonly PendingOrder[],
  currentDate: string,
  serviceLevel: ServiceLevel,
  globalLeadTimeDays: number | null,
): number {
  let alerts = 0;
  for (const sku of skus) {
    const avg = avgDemand(sku.dailySales);
    const std = stdDemand(sku.dailySales);
    const leadTime = globalLeadTimeDays ?? sku.supplierLeadTimeDays;
    const rop = reorderPoint(avg, std, leadTime, serviceLevel);
    const onHand = getOnHand(sku.batches);
    const onOrder = getOnOrderForSku(pendingOrders, sku.id);

    if (onHand <= rop && onHand + onOrder <= rop) {
      alerts += 1;
    }

    for (const batch of sku.batches) {
      if (batch.qty > 0 && expiryRisk(batch, avg, currentDate).status === 'red') {
        alerts += 1;
      }
    }
  }
  return alerts;
}

/**
 * Creates a clean initial LoopstockState from a deterministic MockDataset snapshot.
 */
export function createInitialState(dataset: MockDataset): LoopstockState {
  const skus = cloneSkus(dataset.skus);
  const pendingOrders = dataset.pendingOrders.map((o) => ({ ...o }));
  const rescueEvents = (dataset.initialRescueEvents ?? []).map((e) => ({ ...e }));
  const serviceLevel: ServiceLevel = 95;
  const globalLeadTimeDays: number | null = null;

  return {
    simulationDay: 0,
    currentDate: dataset.simulationStartDate,
    storeProfile: { ...dataset.storeProfile },
    skus,
    pendingOrders,
    rescueEvents,
    wasteEvents: [],
    impactHistory: dataset.impactHistory.map((m) => ({ ...m })),
    serviceLevel,
    globalLeadTimeDays,
    lastToast: null,
    activeAlertCount: countStoreAlerts(
      skus,
      pendingOrders,
      dataset.simulationStartDate,
      serviceLevel,
      globalLeadTimeDays,
    ),
  };
}

/**
 * Advances the store simulation deterministically by 1 day:
 * 1. Delivers pending orders whose arrivalDate <= nextDate as fresh batches.
 * 2. Deducts deterministic daily demand using FEFO batch ordering.
 * 3. Writes off expired batches (expiryDate < nextDate) as waste events.
 * 4. Recomputes alert counts and emits a concise summary toast.
 */
export function simulateNextDay(state: LoopstockState): LoopstockState {
  const prevDate = state.currentDate;
  const nextDate = addDaysISO(prevDate, 1);
  const nextDay = state.simulationDay + 1;

  // 1. Partition pending orders into arrived vs still in transit
  const arrivedOrders: PendingOrder[] = [];
  const remainingOrders: PendingOrder[] = [];
  for (const order of state.pendingOrders) {
    if (order.arrivalDate <= nextDate) {
      arrivedOrders.push(order);
    } else {
      remainingOrders.push(order);
    }
  }

  let unitsSoldTotal = 0;
  let batchesExpiredTotal = 0;
  let unitsExpiredTotal = 0;
  const newWasteEvents: WasteEvent[] = [];

  const updatedSkus: SKU[] = state.skus.map((sku) => {
    const incomingForSku = arrivedOrders.filter((o) => o.skuId === sku.id);
    const shelfLife = CATEGORY_SHELF_LIFE_DAYS[sku.category];

    // Append freshly delivered batches
    const deliveredBatches: Batch[] = incomingForSku.map((order) => ({
      batchId: `${order.orderId}-B`,
      qty: order.qty,
      expiryDate: addDaysISO(nextDate, shelfLife),
    }));

    // Deterministic daily sales from historical pattern (zero Math.random)
    const demandToday =
      sku.dailySales.length > 0
        ? sku.dailySales[state.simulationDay % sku.dailySales.length]
        : 0;

    // Sell from batches that were valid on prevDate, earliest expiry first (FEFO)
    const sellableSorted = sortFEFO(
      sku.batches.filter((b) => b.qty > 0 && b.expiryDate >= prevDate),
    );

    let remainingDemand = demandToday;
    let soldForSku = 0;

    const postSalesBatches: Batch[] = [];
    for (const batch of sellableSorted) {
      if (remainingDemand <= 0) {
        postSalesBatches.push({ ...batch });
        continue;
      }
      const deduct = Math.min(batch.qty, remainingDemand);
      remainingDemand -= deduct;
      soldForSku += deduct;
      const leftover = batch.qty - deduct;
      if (leftover > 0) {
        postSalesBatches.push({ ...batch, qty: leftover });
      }
    }

    unitsSoldTotal += soldForSku;

    // Write off any remaining batches that expired before nextDate
    const survivingBatches: Batch[] = [];
    for (const batch of postSalesBatches) {
      if (batch.expiryDate < nextDate) {
        batchesExpiredTotal += 1;
        unitsExpiredTotal += batch.qty;
        newWasteEvents.push({
          id: `W-${nextDay}-${sku.id}-${batch.batchId}`,
          date: nextDate,
          skuId: sku.id,
          skuName: sku.name,
          category: sku.category,
          batchId: batch.batchId,
          units: batch.qty,
          kgWasted: Math.round(batch.qty * sku.unitWeightKg * 100) / 100,
          valueLost: Math.round(batch.qty * sku.unitCost * 100) / 100,
        });
      } else {
        survivingBatches.push(batch);
      }
    }

    // Merge delivered batches and keep FEFO order
    const allBatches = sortFEFO([...survivingBatches, ...deliveredBatches]);

    // Roll 30-day history forward with realized day's demand/sales so forecasts adapt
    const nextSalesHistory =
      sku.dailySales.length > 0
        ? [...sku.dailySales.slice(1), demandToday]
        : [demandToday];

    return {
      ...sku,
      dailySales: nextSalesHistory,
      batches: allBatches,
    };
  });

  const nextAlertCount = countStoreAlerts(
    updatedSkus,
    remainingOrders,
    nextDate,
    state.serviceLevel,
    state.globalLeadTimeDays,
  );
  const newAlerts = Math.max(0, nextAlertCount - state.activeAlertCount);

  return {
    ...state,
    simulationDay: nextDay,
    currentDate: nextDate,
    skus: updatedSkus,
    pendingOrders: remainingOrders,
    wasteEvents: [...newWasteEvents, ...state.wasteEvents],
    activeAlertCount: nextAlertCount,
    lastToast: {
      id: `sim-${nextDay}-${Date.now()}`,
      dayNumber: nextDay,
      date: nextDate,
      unitsSold: unitsSoldTotal,
      batchesExpired: batchesExpiredTotal,
      unitsExpired: unitsExpiredTotal,
      ordersDelivered: arrivedOrders.length,
      newAlerts,
    },
  };
}

/**
 * Executes a 1-click rescue action on a batch:
 * removes the batch from active shelf stock, records the RescueEvent, and updates alerts.
 */
export function rescueBatchInState(
  state: LoopstockState,
  skuId: string,
  batchId: string,
): LoopstockState {
  const sku = state.skus.find((s) => s.id === skuId);
  if (!sku) return state;

  const batch = sku.batches.find((b) => b.batchId === batchId && b.qty > 0);
  if (!batch) return state;

  const avg = avgDemand(sku.dailySales);
  const suggestion = suggestRescue(batch, avg, state.currentDate);
  if (suggestion.action === 'none') return state;

  const impact = calculateImpact({
    units: batch.qty,
    unitWeightKg: sku.unitWeightKg,
    unitPrice: sku.unitPrice,
    action: suggestion.action,
    markdownPct: suggestion.markdownPct,
  });

  const rescueEvent: RescueEvent = {
    id: `R-${state.simulationDay}-${sku.id}-${batch.batchId}`,
    date: state.currentDate,
    skuId: sku.id,
    skuName: sku.name,
    category: sku.category,
    batchId: batch.batchId,
    units: batch.qty,
    action: suggestion.action,
    markdownPct: suggestion.markdownPct,
    kgSaved: impact.kgSaved,
    moneyRecovered: impact.moneyRecovered,
    co2eAvoidedKg: impact.co2eAvoidedKg,
  };

  const updatedSkus = state.skus.map((s) =>
    s.id === skuId
      ? { ...s, batches: s.batches.filter((b) => b.batchId !== batchId) }
      : s,
  );

  const nextAlertCount = countStoreAlerts(
    updatedSkus,
    state.pendingOrders,
    state.currentDate,
    state.serviceLevel,
    state.globalLeadTimeDays,
  );

  return {
    ...state,
    skus: updatedSkus,
    rescueEvents: [rescueEvent, ...state.rescueEvents],
    activeAlertCount: nextAlertCount,
    lastToast: {
      id: `rescue-${state.simulationDay}-${batchId}`,
      dayNumber: state.simulationDay,
      date: state.currentDate,
      unitsSold: 0,
      batchesExpired: 0,
      unitsExpired: 0,
      ordersDelivered: 0,
      newAlerts: 0,
      message: `Rescued ${batch.qty}× ${sku.name} (${suggestion.action}) — +${impact.kgSaved.toFixed(1)} kg saved`,
    },
  };
}

/**
 * Places a replenishment order into pendingOrders so it delivers after leadTimeDays.
 */
export function placeOrderInState(
  state: LoopstockState,
  skuId: string,
  qty: number,
  leadTimeDays: number,
): LoopstockState {
  if (qty <= 0) return state;
  const sku = state.skus.find((s) => s.id === skuId);
  if (!sku) return state;

  const orderId = `PO-${state.simulationDay}-${sku.id}-${state.pendingOrders.length + 1}`;
  const newOrder: PendingOrder = {
    orderId,
    skuId: sku.id,
    skuName: sku.name,
    category: sku.category,
    qty: Math.ceil(qty),
    orderedDate: state.currentDate,
    arrivalDate: addDaysISO(state.currentDate, Math.max(1, Math.round(leadTimeDays))),
    leadTimeDays: Math.max(1, Math.round(leadTimeDays)),
  };

  const nextOrders = [...state.pendingOrders, newOrder];
  const nextAlertCount = countStoreAlerts(
    state.skus,
    nextOrders,
    state.currentDate,
    state.serviceLevel,
    state.globalLeadTimeDays,
  );

  return {
    ...state,
    pendingOrders: nextOrders,
    activeAlertCount: nextAlertCount,
    lastToast: {
      id: `po-${orderId}`,
      dayNumber: state.simulationDay,
      date: state.currentDate,
      unitsSold: 0,
      batchesExpired: 0,
      unitsExpired: 0,
      ordersDelivered: 0,
      newAlerts: 0,
      message: `Ordered ${newOrder.qty} units of ${sku.name} (ETA ${newOrder.arrivalDate})`,
    },
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serializes reorder rows into CSV with exact columns: sku, name, qty, supplier lead time.
 */
export function buildReorderCsv(
  rows: ReadonlyArray<{ skuId: string; name: string; qty: number; leadTimeDays: number }>,
): string {
  const header = 'sku,name,qty,supplier lead time';
  const lines = rows.map((row) =>
    [
      escapeCsvCell(row.skuId),
      escapeCsvCell(row.name),
      escapeCsvCell(row.qty),
      escapeCsvCell(row.leadTimeDays),
    ].join(','),
  );
  return [header, ...lines].join('\n');
}
