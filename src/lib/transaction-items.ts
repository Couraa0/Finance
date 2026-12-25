import { formatIDR } from '@/lib/format';
import type { ReceiptOcrItem } from '@/types/finance';

export interface EditableLineItem {
  id: string;
  name: string;
  amount: number;
  qty: number;
}

export function createEmptyLineItem(name = '', amount = 0, qty = 1): EditableLineItem {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    amount,
    qty,
  };
}

export function sumLineItems(items: EditableLineItem[]): number {
  return items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}

export function filterValidLineItems(items: EditableLineItem[]): EditableLineItem[] {
  return items.filter((item) => item.name.trim().length > 0 || item.amount > 0);
}

export function toReceiptOcrItems(items: EditableLineItem[]): ReceiptOcrItem[] {
  return filterValidLineItems(items).map((item) => ({
    name: item.name.trim() || 'Item',
    qty: Math.max(1, Math.round(item.qty || 1)),
    price: Math.max(0, Math.round(item.amount || 0)),
  }));
}

export function formatLineItemsAsNotes(items: ReceiptOcrItem[]): string {
  return items
    .map((item) => {
      const qtyPrefix = item.qty && item.qty > 1 ? `${item.qty}x ` : '';
      return `- ${qtyPrefix}${item.name}: ${formatIDR(item.price || 0)}`;
    })
    .join('\n');
}
