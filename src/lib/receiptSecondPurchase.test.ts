import { describe, expect, it } from 'vitest';
import type { GroceryLine } from '../types.ts';
import { MAX_BUYS } from '../shared/grocery.js';
import { fullText, leftAlone, matchedCount, repeatOf, repeatText, worthApplying } from './receiptSecondPurchase.js';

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
    const closed: GroceryLine = { buys: [{ at: '2026-11-03', rc: true }] };
    expect(repeatOf(closed, '2026-11-03')).toEqual({ kind: 'skip', ask: true });
    expect(repeatOf(closed, '2026-11-03', false)).toEqual({ kind: 'skip', ask: true });
    expect(repeatOf(closed, '2026-11-03', true)).toEqual({ kind: 'add', ask: true });
    expect(repeatOf({ buys: [{ at: '2026-11-03T09:00' }] }, '2026-11-03')).toBeNull();
  });
  it('lets a ran-out line with a full log take a ticked purchase, since nothing has to be closed', () => {
    const buys = Array.from({ length: MAX_BUYS }, () => ({ at: '2026-11-01', rc: true as const }));
    expect(repeatOf({ buys }, '2026-11-01', true)).toEqual({ kind: 'add', ask: true });
    expect(repeatOf({ got: true, rc: true, at: '2026-11-20', buys }, '2026-11-01', true)).toEqual({ kind: 'full', ask: true });
  });
  it('leaves a full log alone, and still offers to replace', () => {
    const full: GroceryLine = { ...byReceipt, buys: Array.from({ length: MAX_BUYS }, () => ({ at: '2026-11-01' })) };
    expect(repeatOf(full, '2026-11-20')).toEqual({ kind: 'full', ask: true });
    expect(repeatOf(full, '2026-11-20', false)).toEqual({ kind: 'replace', ask: true });
    expect(leftAlone(repeatOf(full, '2026-11-20'))).toBe(true);
    expect(leftAlone(repeatOf(byReceipt, '2026-11-20'))).toBe(false);
  });
});

describe('a receipt whose rows are left alone', () => {
  const skip = { kind: 'skip', ask: true } as const, full = { kind: 'full', ask: true } as const, add = { kind: 'add', ask: true } as const;
  it('still counts them as matched', () => {
    expect(matchedCount(0, { a: skip, b: full, c: add })).toBe(2);
    expect(matchedCount(3, undefined)).toBe(3);
  });
  it('can still be applied for a typed name, the full-log notice or a To log receipt', () => {
    expect(worthApplying({ a: skip }, [], false)).toBe(false);
    expect(worthApplying({ a: skip }, ['b'], false)).toBe(false);
    expect(worthApplying({ a: skip }, ['a'], false)).toBe(true);
    expect(worthApplying({ a: full }, [], false)).toBe(true);
    expect(worthApplying({ a: skip }, [], true)).toBe(true);
    expect(worthApplying(undefined, ['a'], true)).toBe(false);
  });
});

describe('the words', () => {
  it('say what is kept and added, or why nothing changes', () => {
    expect(repeatText({ kind: 'add', ask: true }, { was: '1 × $4.00', now: '1 × $4.50', at: '2026-11-03' }, 2026)).toBe('Keeps 1 × $4.00 from 3 Nov, adds 1 × $4.50.');
    expect(repeatText({ kind: 'add', ask: true }, { date: '2026-11-03' }, 2026)).toBe('Adds another purchase for 3 Nov.');
    expect(repeatText({ kind: 'skip', ask: true }, { date: '2026-11-03' }, 2026)).toBe('Already recorded for 3 Nov, not changed.');
    expect(repeatText({ kind: 'replace', ask: true }, {}, 2026)).toBe('');
    expect(fullText([])).toBe('');
    expect(fullText(['Eggs'])).toBe(' Not changed, 20 purchases already this month: Eggs.');
  });
});
