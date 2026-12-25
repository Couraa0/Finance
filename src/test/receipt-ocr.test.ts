import { describe, expect, it } from 'vitest';
import { parseReceiptTextHeuristic } from '@/lib/receipt-ocr';
import {
  createEmptyLineItem,
  filterValidLineItems,
  formatLineItemsAsNotes,
  sumLineItems,
  toReceiptOcrItems,
} from '@/lib/transaction-items';

describe('transaction-items helpers', () => {
  it('sums and formats multi-item groceries like Belanja Bulanan', () => {
    const rows = [
      createEmptyLineItem('Ayam', 20_000),
      createEmptyLineItem('Telur', 10_000),
      createEmptyLineItem('Mie', 5_000),
      createEmptyLineItem('', 0),
    ];

    const valid = filterValidLineItems(rows);
    expect(valid).toHaveLength(3);
    expect(sumLineItems(valid)).toBe(35_000);

    const ocrItems = toReceiptOcrItems(rows);
    expect(ocrItems).toEqual([
      { name: 'Ayam', qty: 1, price: 20_000 },
      { name: 'Telur', qty: 1, price: 10_000 },
      { name: 'Mie', qty: 1, price: 5_000 },
    ]);

    const notes = formatLineItemsAsNotes(ocrItems);
    expect(notes).toContain('Ayam');
    expect(notes).toContain('20.000');
    expect(notes).toContain('Telur');
    expect(notes).toContain('Mie');
  });
});

describe('parseReceiptTextHeuristic', () => {
  it('extracts merchant, individual items, and total amount', () => {
    const raw = [
      'TOKO SEGAR JAYA',
      'Ayam 20.000',
      'Telur 10.000',
      'Mie Instan 5.000',
      'TOTAL 35.000',
    ].join('\n');

    const res = parseReceiptTextHeuristic(raw);
    expect(res.merchant).toBe('TOKO SEGAR JAYA');
    expect(res.amount).toBe(35_000);
    expect(res.items).toEqual([
      { name: 'Ayam', qty: 1, price: 20_000 },
      { name: 'Telur', qty: 1, price: 10_000 },
      { name: 'Mie Instan', qty: 1, price: 5_000 },
    ]);
  });
});
