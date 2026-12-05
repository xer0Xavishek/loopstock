export type Category = 'personal-care' | 'home-care' | 'hygiene' | 'household';

export type ServiceLevel = 90 | 95 | 99;

export type ExpiryStatus = 'red' | 'amber' | 'green';

export type RescueActionType = 'none' | 'donate' | 'bundle' | 'markdown';

export interface Batch {
  batchId: string;
  qty: number;
  expiryDate: string; // ISO YYYY-MM-DD
}

export interface SKU {
  id: string;
  name: string;
  category: Category;
  unitCost: number;
  unitPrice: number;
  unitWeightKg: number;
  supplierLeadTimeDays: number; // 1–7 base supplier lead time
  dailySales: number[]; // 30-day trailing daily sales history
  batches: Batch[];
}

export interface PendingOrder {
  orderId: string;
  skuId: string;
  skuName: string;
  category: Category;
  qty: number;
  orderedDate: string;
  arrivalDate: string;
  leadTimeDays: number;
}

export interface RescueEvent {
  id: string;
  date: string;
  skuId: string;
  skuName: string;
  category: Category;
  batchId: string;
  units: number;
  action: Exclude<RescueActionType, 'none'>;
  markdownPct: number;
  kgSaved: number;
  moneyRecovered: number;
  co2eAvoidedKg: number;
}

export interface WasteEvent {
  id: string;
  date: string;
  skuId: string;
  skuName: string;
  category: Category;
  batchId: string;
  units: number;
  kgWasted: number;
  valueLost: number;
}

export interface ImpactMonth {
  month: string; // YYYY-MM
  label: string;
  kgSaved: number;
  moneyRecovered: number;
  co2eAvoidedKg: number;
  kgWasted: number;
}

export interface StoreProfile {
  storeId: string;
  storeName: string;
  location: string;
  tier: string;
  currencyCode: 'BDT' | 'USD';
}

export interface SimulationToast {
  id: string;
  dayNumber: number;
  date: string;
  unitsSold: number;
  batchesExpired: number;
  unitsExpired: number;
  ordersDelivered: number;
  newAlerts: number;
  message?: string;
}

export interface MockDataset {
  simulationStartDate: string;
  storeProfile: StoreProfile;
  skus: SKU[];
  pendingOrders: PendingOrder[];
  initialRescueEvents?: RescueEvent[];
  impactHistory: ImpactMonth[];
}

export interface LoopstockState {
  simulationDay: number;
  currentDate: string;
  storeProfile: StoreProfile;
  skus: SKU[];
  pendingOrders: PendingOrder[];
  rescueEvents: RescueEvent[];
  wasteEvents: WasteEvent[];
  impactHistory: ImpactMonth[];
  serviceLevel: ServiceLevel;
  globalLeadTimeDays: number | null;
  lastToast: SimulationToast | null;
  activeAlertCount: number;
}

export interface ExpiryRiskResult {
  score: number; // 0–100
  status: ExpiryStatus;
  daysLeft: number;
  sellThroughDays: number;
  surplusQty: number;
  unsellable: boolean;
}

export interface RescueSuggestion {
  action: RescueActionType;
  markdownPct: number; // Fraction [0, 1]
  reason: string;
  surplusQty: number;
}

export interface ImpactMetrics {
  kgSaved: number;
  moneyRecovered: number;
  co2eAvoidedKg: number;
}
