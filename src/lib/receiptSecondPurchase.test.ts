import { describe, expect, it } from 'vitest';
import type { GroceryLine } from '../types.ts';
import { MAX_BUYS } from '../shared/grocery.js';
import { fullText, leftAlone, repeatOf, repeatText } from './receiptSecondPurchase.js';

const byReceipt: GroceryLine = { got: true, rc: true, at: '2026-11-03', qty: 1, cents: 400 };
const byHand: GroceryLine = { got: true, at: '2026-11-03T10:15', qty: 1, cents: 400 };

describe('repeatOf', () => {
  it('adds for a receipt tick, replaces for a hand tick, and the checkbox turns either round', () => {
    expect(repeatOf(byReceipt, '2026-11-20')).toEqual({ kind: 'add', ask: true });
    expect(repeatOf(byHand, '2026-11-20')).toEqual({ kind: 'replace', ask: true });
    expect(repeatOf(byReceipt, '2026-11-20', false)).toEqual({ kind: 'replace', ask: true });
    expect(repeatOf(byHand, '2026-11-20', true)).toEqual({ kind: 'add', ask: true });
  });
  it('says nothing for the same day (a hand stamp has a time), no dates, or nothing bought', () => {
    expect(repeatOf(byHand, '2026-11-03')).toBeNull();
    expect(repeatOf(byReceipt, undefined)).toBeNull();
    expect(repeatOf({ got: true, rc: true }, '2026-11-20')).toBeNull();
    expect(repeatOf(undefined, '2026-11-20')).toBeNull();
    expect(repeatOf({ have: true }, '2026-11-20')).toBeNull();
  });
  it('skips a date an earlier receipt already closed, but not one closed by hand', () => {
    expect(repeatOf({ buys: [{ at: '2026-11-03', rc: true }] }, '2026-11-03')).toEqual({ kind: 'skip', ask: false });
    expect(repeatOf({ buys: [{ at: '2026-11-03T09:00' }] }, '2026-11-03')).toBeNull();
  });
  it('leaves a full log alone, and still offers to replace', () => {
    const full: GroceryLine = { ...byReceipt, buys: Array.from({ length: MAX_BUYS }, () => ({ at: '2026-11-01' })) };
    expect(repeatOf(full, '2026-11-20')).toEqual({ kind: 'full', ask: true });
    expect(repeatOf(full, '2026-11-20', false)).toEqual({ kind: 'replace', ask: true });
    expect(leftAlone(repeatOf(full, '2026-11-20'))).toBe(true);
    expect(leftAlone(repeatOf(byReceipt, '2026-11-20'))).toBe(false);
  });
});

describe('the words', () => {
  it('say what is kept and added, or why nothing changes', () => {
    expect(repeatText({ kind: 'add', ask: true }, { was: '1 × $4.00', now: '1 × $4.50', at: '2026-11-03' }, 2026)).toBe('Keeps 1 × $4.00 from 3 Nov, adds 1 × $4.50.');
    expect(repeatText({ kind: 'skip', ask: false }, { date: '2026-11-03' }, 2026)).toBe('Already recorded for 3 Nov, not changed.');
    expect(repeatText({ kind: 'replace', ask: true }, {}, 2026)).toBe('');
    expect(fullText([])).toBe('');
    expect(fullText(['Eggs'])).toBe(' Not changed, 20 purchases already this month: Eggs.');
  });
});
