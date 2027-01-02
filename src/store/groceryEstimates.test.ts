import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';
import { lineOf, monthKey, shiftMonth } from '../lib/grocery.js';
import { applyPlan, restoreSnapshot, takeSnapshot, type Plan } from '../lib/groceryReceipt.js';

// Brief assistant-price-estimates, PR 1: saving estimated prices to month lines, what clears the mark, and Undo.
type Store = typeof import('./useAppStore.js').useAppStore;
let useAppStore: Store; const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
beforeEach(async () => {
  clearStorage();
  const { normGrocery } = await import('../lib/grocery.js');
  useAppStore.setState({ grocery: normGrocery(null), groceryMonths: {}, removed: null });
});

const MK = monthKey(new Date());
const LAST = shiftMonth(MK, -1);
/** An item with no price, ticked bought in `month` (so its line is bought and unpriced). */
const bought = (n: string, month = MK) => {
  st().addGroceryItem({ n, store: 'Aldi', qty: '2', price: '', every: true });
  const id = st().grocery.items.find(i => i.n === n)!.id;
  st().setGroceryGot(month, id, true, `${month}-03T10:00`);
  return id;
};
const item = (id: string) => st().grocery.items.find(i => i.id === id)!;
const line = (id: string, month = MK) => st().groceryMonths[month]?.lines[id];

describe('saveGroceryEstimates', () => {
  it('writes the price and the mark to the month line only, leaving the usual price, receipt mark and date', () => {
    const id = bought('Bananas');
    st().markGroceryFromReceipt(MK, id);
    const main = structuredClone(st().grocery);
    const r = st().saveGroceryEstimates([{ month: MK, id, cents: 180 }]);
    expect(r).toEqual({ saved: [{ month: MK, id, cents: 180 }], skipped: [] });
    expect(line(id)).toEqual({ got: true, rc: true, qty: 2, cents: 180, est: true, at: `${MK}-03T10:00` });
    expect(st().grocery).toEqual(main); // never the item's usual price
    expect(st().removed).toMatchObject({ scope: 'groceryest', verb: 'Saved', text: '1 estimated price' });
  });
  it('Undo puts the lines back exactly, over two months', () => {
    const a = bought('Bananas'); const b = bought('Tortillas', LAST);
    const before = structuredClone(st().groceryMonths);
    st().saveGroceryEstimates([{ month: MK, id: a, cents: 180 }, { month: LAST, id: b, cents: 229 }]);
    expect(line(b, LAST)?.est).toBe(true);
    st().undoRemoved();
    expect(st().groceryMonths).toEqual(before);
  });
  it('skips a line that was priced, unticked or removed, and saves the rest', () => {
    const priced = bought('Priced'), unticked = bought('Unticked'), gone = bought('Gone'), ok = bought('Ok');
    st().setGroceryCents(MK, priced, 500);
    st().setGroceryGot(MK, unticked, false);
    st().removeGroceryItem(gone);
    const r = st().saveGroceryEstimates([priced, unticked, gone, ok].map(id => ({ month: MK, id, cents: 100 })));
    expect(r.saved.map(e => e.id)).toEqual([ok]);
    expect(r.skipped.map(e => e.id)).toEqual([priced, unticked, gone]);
    expect(line(priced)).toMatchObject({ cents: 500 });
    expect(line(priced)?.est).toBeUndefined();
  });
  it('refuses a price that is not whole cents above zero, and makes no Undo when nothing was saved', () => {
    const id = bought('Bananas');
    const r = st().saveGroceryEstimates([{ month: MK, id, cents: 0 }, { month: MK, id, cents: 1.5 }, { month: 'x', id, cents: 100 }]);
    expect(r.saved).toEqual([]);
    expect(st().removed).toBeNull();
  });
  it('does nothing while data is still loading', () => {
    const id = bought('Bananas');
    const blocked = st().blocked;
    useAppStore.setState({ blocked: () => true });
    expect(st().saveGroceryEstimates([{ month: MK, id, cents: 100 }])).toMatchObject({ saved: [] });
    useAppStore.setState({ blocked });
    expect(line(id)?.cents).toBeUndefined();
  });
  it('Undo after the line was unticked takes the estimate back without marking it unpriced', () => {
    const id = bought('Bananas');
    st().saveGroceryEstimates([{ month: MK, id, cents: 180 }]);
    st().setGroceryGot(MK, id, false);
    expect(line(id)).toMatchObject({ cents: 180, est: true });
    st().undoRemoved();
    expect(line(id)).toEqual({ qty: 2 });
  });
  it('Undo leaves a price typed since', () => {
    const id = bought('Bananas');
    st().saveGroceryEstimates([{ month: MK, id, cents: 180 }]);
    st().setGroceryCents(MK, id, 210);
    st().undoRemoved();
    expect(line(id)).toMatchObject({ cents: 210 });
  });
});

describe('what clears the mark', () => {
  const estimated = () => { const id = bought('Bananas'); st().saveGroceryEstimates([{ month: MK, id, cents: 180 }]); return id; };
  it('a typed price, even the same one', () => {
    const id = estimated();
    st().setGroceryCents(MK, id, 180);
    expect(line(id)).toMatchObject({ cents: 180 });
    expect(line(id)?.est).toBeUndefined();
  });
  it('clearing the price', () => {
    const id = estimated();
    st().setGroceryCents(MK, id, null);
    expect(line(id)?.est).toBeUndefined();
    expect(line(id)?.unpriced).toBe(true);
  });
  it('a price per pack', () => {
    const id = estimated();
    st().setGroceryPrices(MK, id, [200, 250]);
    expect(line(id)?.est).toBeUndefined();
  });
  it('a receipt line, with Undo bringing the estimate back', () => {
    const id = estimated();
    const plan: Plan = { steps: [{ kind: 'single', id, qty: 2, cents: 180 }], items: 1, itemsCents: 360, check: { diffCents: null, subtotalDiffCents: 0, subtotalCents: null } as Plan['check'], taxStore: null, credit: 0, coupons: 0, creditStore: null, notes: {}, moves: [], makeUsual: false, untick: [] };
    const snap = takeSnapshot(plan, MK, st().groceryMonths[MK]!.lines, st().grocery.items, undefined);
    applyPlan(plan, MK, st());
    expect(line(id)).toMatchObject({ cents: 180, rc: true });
    expect(line(id)?.est).toBeUndefined();
    restoreSnapshot(snap, st());
    expect(line(id)).toMatchObject({ cents: 180, est: true });
  });
  it('but not a changed count', () => {
    const id = estimated();
    st().setGroceryQty(MK, id, 3);
    expect(line(id)).toMatchObject({ qty: 3, cents: 180, est: true });
  });
});

describe('the mark stays with the purchase', () => {
  it('Ran out closes it into the log still marked, and buying again starts unmarked', () => {
    const id = bought('Bananas');
    st().saveGroceryEstimates([{ month: MK, id, cents: 180 }]);
    st().setGroceryHave(MK, id, false);
    expect(line(id)?.buys).toEqual([expect.objectContaining({ cents: 180, est: true })]);
    expect(line(id)?.est).toBeUndefined();
    st().setGroceryGot(MK, id, true);
    expect(line(id)?.est).toBeUndefined();
    expect(lineOf(item(id), st().groceryMonths[MK]!).cents).toBeNull();
  });
});
