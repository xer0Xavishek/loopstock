import type { Category } from '../types/inventory';

/**
 * Formats monetary amounts cleanly in Bangladeshi Taka (৳) or USD ($).
 */
export function formatCurrency(amount: number, currencyCode: 'BDT' | 'USD' = 'BDT'): string {
  const rounded = Math.round(amount);
  const formatted = rounded.toLocaleString('en-US');
  return currencyCode === 'BDT' ? `৳${formatted}` : `$${amount.toFixed(2)}`;
}

export function formatKg(kg: number): string {
  return `${kg.toFixed(1)} kg`;
}

export function formatDateShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateFull(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function categoryLabel(category: Category): string {
  switch (category) {
    case 'personal-care':
      return 'Personal Care';
    case 'home-care':
      return 'Home Care';
    case 'hygiene':
      return 'Hygiene & Paper';
    case 'household':
      return 'Household Utility';
  }
}
