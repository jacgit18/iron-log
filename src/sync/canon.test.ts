import { describe, expect, it } from 'vitest';
import { canonOf, stable } from './canon.js';

describe('canonOf', () => {
  it('stable JSON does not depend on key order', () => {
    expect(stable({ b: 1, a: { d: 2, c: 3 } })).toBe(stable({ a: { c: 3, d: 2 }, b: 1 }));
  });
  it('a grocery month is compared by its record, whatever order its lines were written in (ADR 039)', () => {
    const a = canonOf({ table: 'grocery_months', key: '2026-10', record: { lines: { kale: { got: true, qty: 2 } }, pulled: [] } });
    const b = canonOf({ table: 'grocery_months', key: '2026-10', record: { pulled: [], lines: { kale: { qty: 2, got: true } } } });
    expect(a).toBe(b);
    expect(canonOf({ table: 'grocery_months', key: '2026-10', record: { lines: {}, pulled: [] } })).not.toBe(a);
  });
  it('a log entry is compared with its step name, and an entry without one equals one that never had the key (ADR 158)', () => {
    const entry = { d: '2026-10-05', w: 45, r: 10, slot: 'A-d1s1', wk: '2026-10-04' };
    const of = (e: object) => canonOf({ table: 'log_entries', key: 'L1', exerciseId: 'pullup', entry: e as never } as never);
    expect(of({ ...entry, stepName: 'Negative pull-up' })).not.toBe(of(entry));
    expect(of({ ...entry, stepName: 'Negative pull-up' })).not.toBe(of({ ...entry, stepName: 'Pull-up' }));
    expect(of({ ...entry, stepName: '' })).toBe(of(entry));
    expect(of({ ...entry, stepName: undefined })).toBe(of(entry));
  });
  it('a grocery item row is compared with its position', () => {
    const item = { id: 'kale', n: 'Kale', store: '', qty: 1, cents: null, every: true, out: false };
    expect(canonOf({ table: 'list_items', key: 'grocery_item/kale', list: 'grocery_item', position: 0, item })).not.toBe(canonOf({ table: 'list_items', key: 'grocery_item/kale', list: 'grocery_item', position: 1, item }));
  });
});
