import React, { createContext, useContext, useReducer } from 'react';
import rawMockData from '../data/mock.json';
import {
  countStoreAlerts,
  createInitialState,
  placeOrderInState,
  rescueBatchInState,
  simulateNextDay,
} from '../lib/simulation';
import type { LoopstockState, MockDataset, ServiceLevel } from '../types/inventory';

const mockDataset = rawMockData as MockDataset;

type LoopstockAction =
  | { type: 'SIMULATE_NEXT_DAY' }
  | { type: 'RESET_DEMO' }
  | { type: 'RESCUE_BATCH'; skuId: string; batchId: string }
  | { type: 'PLACE_ORDER'; skuId: string; qty: number; leadTimeDays: number }
  | { type: 'SET_SERVICE_LEVEL'; serviceLevel: ServiceLevel }
  | { type: 'SET_GLOBAL_LEAD_TIME'; days: number | null }
  | { type: 'CLEAR_TOAST' };

function loopstockReducer(state: LoopstockState, action: LoopstockAction): LoopstockState {
  switch (action.type) {
    case 'SIMULATE_NEXT_DAY':
      return simulateNextDay(state);

    case 'RESET_DEMO':
      return createInitialState(mockDataset);

    case 'RESCUE_BATCH':
      return rescueBatchInState(state, action.skuId, action.batchId);

    case 'PLACE_ORDER':
      return placeOrderInState(state, action.skuId, action.qty, action.leadTimeDays);

    case 'SET_SERVICE_LEVEL': {
      const nextAlertCount = countStoreAlerts(
        state.skus,
        state.pendingOrders,
        state.currentDate,
        action.serviceLevel,
        state.globalLeadTimeDays,
      );
      return {
        ...state,
        serviceLevel: action.serviceLevel,
        activeAlertCount: nextAlertCount,
      };
    }

    case 'SET_GLOBAL_LEAD_TIME': {
      const nextAlertCount = countStoreAlerts(
        state.skus,
        state.pendingOrders,
        state.currentDate,
        state.serviceLevel,
        action.days,
      );
      return {
        ...state,
        globalLeadTimeDays: action.days,
        activeAlertCount: nextAlertCount,
      };
    }

    case 'CLEAR_TOAST':
      return { ...state, lastToast: null };
  }
}

interface LoopstockContextValue {
  state: LoopstockState;
  simulateDay: () => void;
  resetDemo: () => void;
  rescueBatch: (skuId: string, batchId: string) => void;
  placeOrder: (skuId: string, qty: number, leadTimeDays: number) => void;
  setServiceLevel: (serviceLevel: ServiceLevel) => void;
  setGlobalLeadTime: (days: number | null) => void;
  clearToast: () => void;
}

const LoopstockContext = createContext<LoopstockContextValue | null>(null);

export function LoopstockProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(
    loopstockReducer,
    mockDataset,
    createInitialState,
  );

  const value: LoopstockContextValue = {
    state,
    simulateDay: () => dispatch({ type: 'SIMULATE_NEXT_DAY' }),
    resetDemo: () => dispatch({ type: 'RESET_DEMO' }),
    rescueBatch: (skuId, batchId) =>
      dispatch({ type: 'RESCUE_BATCH', skuId, batchId }),
    placeOrder: (skuId, qty, leadTimeDays) =>
      dispatch({ type: 'PLACE_ORDER', skuId, qty, leadTimeDays }),
    setServiceLevel: (serviceLevel) =>
      dispatch({ type: 'SET_SERVICE_LEVEL', serviceLevel }),
    setGlobalLeadTime: (days) =>
      dispatch({ type: 'SET_GLOBAL_LEAD_TIME', days }),
    clearToast: () => dispatch({ type: 'CLEAR_TOAST' }),
  };

  return (
    <LoopstockContext.Provider value={value}>
      {children}
    </LoopstockContext.Provider>
  );
}

export function useLoopstock(): LoopstockContextValue {
  const ctx = useContext(LoopstockContext);
  if (!ctx) {
    throw new Error('useLoopstock must be used inside a LoopstockProvider');
  }
  return ctx;
}
