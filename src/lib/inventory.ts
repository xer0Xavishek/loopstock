import type {
  Batch,
  Category,
  ExpiryRiskResult,
  ExpiryStatus,
  ImpactMetrics,
  PendingOrder,
  RescueActionType,
  RescueSuggestion,
  ServiceLevel,
  SKU,
} from '../types/inventory';

/**
 * Normal distribution z-scores mapped to target cycle service levels.
 */
export const SERVICE_LEVEL_Z: Record<ServiceLevel, number> = {
  90: 1.28,
  95: 1.65,
  99: 2.33,
};

/** Default periodic order-up-to review horizon in days. */
export const REVIEW_PERIOD_DAYS = 7;

/**
 * Conservative packaged FMCG waste emissions multiplier:
 * 1 kg of packaged non-consumable stock rescued from disposal avoids ~2.5 kg CO2e
 * (embodied packaging, surfactants/formulation & landfill/incineration lifecycle).
 */
export const CO2E_PER_KG = 2.5;

/** Default promotional markdown fraction applied to small-surplus bundle packs. */
export const BUNDLE_MARKDOWN_PCT = 0.15;

/** Default shelf life in days assigned to newly delivered replenishment batches by category. */
export const CATEGORY_SHELF_LIFE_DAYS: Record<Category, number> = {
  'personal-care': 90,
  'home-care': 120,
  hygiene: 60,
  household: 180,
};

const MS_PER_DAY = 86_400_000;

/**
 * Parses an ISO YYYY-MM-DD date string into UTC midnight epoch milliseconds.
 */
export function parseISODateUTC(isoDate: string): number {
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  return Date.UTC(year, month - 1, day);
}

/**
 * Returns a new ISO YYYY-MM-DD string shifted by the given whole number of days.
 */
export function addDaysISO(isoDate: string, days: number): string {
  const utc = parseISODateUTC(isoDate) + Math.trunc(days) * MS_PER_DAY;
  return new Date(utc).toISOString().slice(0, 10);
}

/**
 * Computes signed whole-day difference (targetIso - baseIso).
 * Returns 0 if both dates are the same day, negative if target is in the past.
 */
export function diffDaysISO(targetIso: string, baseIso: string): number {
  return Math.round((parseISODateUTC(targetIso) - parseISODateUTC(baseIso)) / MS_PER_DAY);
}

/**
 * Arithmetic mean of daily unit sales. Returns 0 when sales history is empty.
 */
export function avgDemand(sales: readonly number[]): number {
  if (sales.length === 0) return 0;
  const total = sales.reduce((sum, val) => sum + Math.max(0, val), 0);
  return total / sales.length;
}

/**
 * Sample standard deviation of daily unit sales.
 * Returns 0 when fewer than 2 observations exist.
 */
export function stdDemand(sales: readonly number[]): number {
  if (sales.length <= 1) return 0;
  const mean = avgDemand(sales);
  const varianceSum = sales.reduce((acc, val) => {
    const delta = Math.max(0, val) - mean;
    return acc + delta * delta;
  }, 0);
  return Math.sqrt(varianceSum / (sales.length - 1));
}

/**
 * Buffer stock protecting against demand variability across supplier lead time:
 * safetyStock = z * stdDev * sqrt(leadTime).
 */
export function safetyStock(
  stdDev: number,
  leadTimeDays: number,
  serviceLevel: ServiceLevel,
): number {
  const z = SERVICE_LEVEL_Z[serviceLevel];
  return z * Math.max(0, stdDev) * Math.sqrt(Math.max(0, leadTimeDays));
}

/**
 * Inventory threshold at which a replenishment order must be placed:
 * reorderPoint = avgDemand * leadTime + safetyStock.
 */
export function reorderPoint(
  avgDailyDemand: number,
  stdDev: number,
  leadTimeDays: number,
  serviceLevel: ServiceLevel,
): number {
  const safeAvg = Math.max(0, avgDailyDemand);
  const safeLead = Math.max(0, leadTimeDays);
  return safeAvg * safeLead + safetyStock(stdDev, safeLead, serviceLevel);
}

/**
 * Order-up-to replenishment quantity covering lead time + review period:
 * orderQty = max(0, ceil(reorderPoint + avgDemand * reviewPeriod - onHand - onOrder)).
 */
export function orderQty(params: {
  reorderPoint: number;
  avgDailyDemand: number;
  onHand: number;
  onOrder: number;
  reviewPeriodDays?: number;
}): number {
  const reviewPeriod = params.reviewPeriodDays ?? REVIEW_PERIOD_DAYS;
  const safeAvg = Math.max(0, params.avgDailyDemand);
  const safeRop = Math.max(0, params.reorderPoint);
  const safeOnHand = Math.max(0, params.onHand);
  const safeOnOrder = Math.max(0, params.onOrder);

  if (safeAvg === 0 && safeRop === 0) return 0;

  const raw = safeRop + safeAvg * Math.max(0, reviewPeriod) - safeOnHand - safeOnOrder;
  return Math.max(0, Math.ceil(raw));
}

/**
 * Estimated days of remaining inventory cover at current average daily demand.
 * Returns 0 if onHand <= 0, and Infinity when onHand > 0 with zero demand.
 */
export function daysOfCover(onHand: number, avgDailyDemand: number): number {
  if (onHand <= 0) return 0;
  if (avgDailyDemand <= 0) return Infinity;
  return onHand / avgDailyDemand;
}

/**
 * Sorts batches by First-Expired, First-Out (FEFO):
 * earliest expiryDate ascending; ties broken by larger qty first, then batchId.
 */
export function sortFEFO(batches: readonly Batch[]): Batch[] {
  return [...batches].sort((a, b) => {
    const dateCmp = a.expiryDate.localeCompare(b.expiryDate);
    if (dateCmp !== 0) return dateCmp;
    if (b.qty !== a.qty) return b.qty - a.qty;
    return a.batchId.localeCompare(b.batchId);
  });
}

/**
 * Evaluates a batch's 0–100 expiry risk score and Red/Amber/Green status:
 * - Red: daysLeft <= 2 or projected sell-through exceeds daysLeft (unsellable before expiry)
 * - Amber: 3–7 days left and sellable before expiry
 * - Green: 8+ days left and sellable before expiry
 */
export function expiryRisk(
  batch: Batch,
  avgDailyDemand: number,
  currentDate: string,
): ExpiryRiskResult {
  const daysLeft = diffDaysISO(batch.expiryDate, currentDate);
  const safeQty = Math.max(0, batch.qty);
  const safeAvg = Math.max(0, avgDailyDemand);

  if (safeQty === 0) {
    return {
      score: 0,
      status: 'green',
      daysLeft,
      sellThroughDays: 0,
      surplusQty: 0,
      unsellable: false,
    };
  }

  const sellThroughDays = safeAvg > 0 ? safeQty / safeAvg : Infinity;
  const sellableCapacity = safeAvg * Math.max(0, daysLeft);
  const surplusQty = Math.max(0, Math.ceil(safeQty - sellableCapacity));
  const unsellable = daysLeft <= 0 || safeAvg <= 0 || sellThroughDays > daysLeft;

  if (daysLeft <= 0) {
    return {
      score: 100,
      status: 'red',
      daysLeft,
      sellThroughDays,
      surplusQty: safeQty,
      unsellable: true,
    };
  }

  if (daysLeft <= 2 || unsellable) {
    const surplusRatio = Math.min(1, surplusQty / safeQty);
    let score: number;
    if (daysLeft <= 2) {
      const proximity = daysLeft === 1 ? 10 : 0;
      score = Math.min(100, Math.round(80 + proximity + 10 * surplusRatio));
    } else {
      const proximityBonus = Math.max(0, 5 - Math.min(5, daysLeft - 2));
      score = Math.min(99, Math.round(70 + 24 * surplusRatio + proximityBonus));
    }
    return {
      score,
      status: 'red',
      daysLeft,
      sellThroughDays,
      surplusQty,
      unsellable,
    };
  }

  if (daysLeft <= 7) {
    const utilization = Math.min(1, sellThroughDays / daysLeft);
    const proximity = (8 - daysLeft) / 5;
    const score = Math.min(69, Math.max(35, Math.round(35 + 20 * proximity + 14 * utilization)));
    return {
      score,
      status: 'amber',
      daysLeft,
      sellThroughDays,
      surplusQty: 0,
      unsellable: false,
    };
  }

  const utilization = Math.min(1, sellThroughDays / daysLeft);
  const score = Math.min(34, Math.max(2, Math.round(28 * utilization + Math.max(0, 30 - daysLeft) * 0.2)));
  return {
    score,
    status: 'green',
    daysLeft,
    sellThroughDays,
    surplusQty: 0,
    unsellable: false,
  };
}

/**
 * Recommends the highest-recovery rescue intervention for a batch before spoilage:
 * - Sellable before expiry -> no action
 * - daysLeft <= 1 -> donate (100% write-off diverted to NGO hygiene drive, 0 revenue recovered)
 * - surplusQty <= 6 -> bundle (15% bundle promo)
 * - otherwise -> markdown 50% (2d), 30% (3–4d), or 20% (5+d)
 */
export function suggestRescue(
  batch: Batch,
  avgDailyDemand: number,
  currentDate: string,
): RescueSuggestion {
  const risk = expiryRisk(batch, avgDailyDemand, currentDate);

  if (batch.qty <= 0 || !risk.unsellable) {
    return {
      action: 'none',
      markdownPct: 0,
      reason: 'Projected to sell through before expiry',
      surplusQty: 0,
    };
  }

  if (risk.daysLeft <= 1) {
    return {
      action: 'donate',
      markdownPct: 1,
      reason:
        risk.daysLeft <= 0
          ? 'Expires today — donate to community shelter / NGO hygiene drive'
          : '1 day remaining — route surplus to NGO / CSR donation before write-off',
      surplusQty: risk.surplusQty,
    };
  }

  if (risk.surplusQty <= 6) {
    return {
      action: 'bundle',
      markdownPct: BUNDLE_MARKDOWN_PCT,
      reason: `Small surplus (${risk.surplusQty} units) — pair into a ${Math.round(BUNDLE_MARKDOWN_PCT * 100)}% value bundle`,
      surplusQty: risk.surplusQty,
    };
  }

  let markdownPct = 0.2;
  if (risk.daysLeft === 2) {
    markdownPct = 0.5;
  } else if (risk.daysLeft <= 4) {
    markdownPct = 0.3;
  }

  return {
    action: 'markdown',
    markdownPct,
    reason: `${Math.round(markdownPct * 100)}% markdown clears ${risk.surplusQty} surplus units within ${risk.daysLeft} days`,
    surplusQty: risk.surplusQty,
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes UN SDG 12.5 environmental and financial recovery metrics for a rescued batch.
 * - kgSaved = units * unitWeightKg
 * - moneyRecovered = units * unitPrice * (1 - markdownPct) for markdown/bundle, 0 for donate
 * - co2eAvoidedKg = kgSaved * CO2E_PER_KG (2.5)
 */
export function calculateImpact(params: {
  units: number;
  unitWeightKg: number;
  unitPrice: number;
  action: Exclude<RescueActionType, 'none'>;
  markdownPct: number;
}): ImpactMetrics {
  const safeUnits = Math.max(0, params.units);
  const kgSaved = round2(safeUnits * Math.max(0, params.unitWeightKg));
  const recoveryFactor = Math.max(0, 1 - Math.min(1, Math.max(0, params.markdownPct)));
  const moneyRecovered =
    params.action === 'markdown' || params.action === 'bundle'
      ? round2(safeUnits * Math.max(0, params.unitPrice) * recoveryFactor)
      : 0;
  const co2eAvoidedKg = round2(kgSaved * CO2E_PER_KG);

  return {
    kgSaved,
    moneyRecovered,
    co2eAvoidedKg,
  };
}

/** Total units currently on hand across active batches. */
export function getOnHand(batches: readonly Batch[]): number {
  return batches.reduce((sum, batch) => sum + Math.max(0, batch.qty), 0);
}

/** Total incoming units currently in transit for a SKU. */
export function getOnOrderForSku(pendingOrders: readonly PendingOrder[], skuId: string): number {
  return pendingOrders
    .filter((order) => order.skuId === skuId)
    .reduce((sum, order) => sum + Math.max(0, order.qty), 0);
}

/** Worst expiry status across all non-empty batches of a SKU. */
export function getSkuExpiryStatus(sku: SKU, currentDate: string): ExpiryStatus {
  const avg = avgDemand(sku.dailySales);
  const active = sku.batches.filter((b) => b.qty > 0);
  if (active.length === 0) return 'green';

  let worst: ExpiryStatus = 'green';
  for (const batch of active) {
    const { status } = expiryRisk(batch, avg, currentDate);
    if (status === 'red') return 'red';
    if (status === 'amber') worst = 'amber';
  }
  return worst;
}
