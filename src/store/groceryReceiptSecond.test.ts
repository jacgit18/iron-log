import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';
import { applyPlan, planReceipt, restoreSnapshot, takeSnapshot, withoutReceiptMoney, type Choice } from '../lib/groceryReceipt.js';
import { spendByMonth } from '../lib/grocery.js';
import type { Receipt } from '../shared/receipt.js';

// Brief receipt-second-purchase: the real store, Apply and Undo run as the review sheet runs them.
type Store = typeof import('./useAppStore.js').useAppStore;
let useAppStore: Store; const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
beforeEach(async () => {
  clearStorage();
  const { normGrocery } = await import('../lib/grocery.js');
  useAppStore.setState({ grocery: normGrocery(null), groceryMonths: {} });
});

const MK = '2026-11';
const receipt = (date: string | undefined, cents: number, store = "BJ's"): Receipt => ({ store, ...(date ? { date } : {}), totalCents: cents, lines: [{ text: 'EGGS', qty: 1, grossCents: cents, discountCents: 0, matchId: 'x' }] });
const setup = () => { st().addGroceryItem({ n: 'Eggs', store: "BJ's", qty: '1', price: '4.00', every: true }); return st().grocery.items[0]!.id; };
const planFor = (r: Receipt, id: string, second?: Record<string, boolean>, at: string | null = "BJ's") =>
  planReceipt(r, [{ itemId: id, include: true }] as Choice[], st().grocery.items, at, [], { at, makeUsual: null, g: st().grocery, lines: st().groceryMonths[MK]?.lines ?? {}, second });
const apply = (r: Receipt, id: string, second?: Record<string, boolean>, at: string | null = "BJ's") => {
  const plan = planFor(r, id, second, at);
  const m = st().groceryMonths[MK];
  const snap = takeSnapshot(plan, MK, m?.lines ?? {}, st().grocery.items, m?.tax, [], m?.credit);
  const done = applyPlan(plan, MK, st(), undefined, r.date);
  return { plan, snap, done };
};
const line = (id: string) => st().groceryMonths[MK]?.lines[id];
const spent = () => spendByMonth(st().grocery, st().groceryMonths, MK, 1)[0]!.spent;

describe('a later receipt for an item already bought this month', () => {
  it('keeps both purchases and the month total is both', () => {
    const id = setup();
    apply(receipt('2026-11-03', 400), id);
    apply(receipt('2026-11-20', 450), id);
    expect(line(id)!.buys).toHaveLength(1);
    expect(line(id)!.buys![0]).toMatchObject({ at: '2026-11-03', qty: 1, cents: 400, store: "BJ's", rc: true });
    expect(line(id)).toMatchObject({ got: true, rc: true, at: '2026-11-20', qty: 1, cents: 450 });
    expect(spent()).toBe(850);
  });
  it('replaces a hand tick unless the checkbox is turned on', () => {
    const id = setup();
    st().setGroceryGot(MK, id, true, '2026-11-02T10:15');
    expect(planFor(receipt('2026-11-20', 450), id).repeats?.[id]).toMatchObject({ kind: 'replace', ask: true });
    const a = apply(receipt('2026-11-20', 450), id);
    expect(line(id)!.buys).toBeUndefined();
    expect(spent()).toBe(450);
    restoreSnapshot(a.snap, st());
    apply(receipt('2026-11-20', 450), id, { [id]: true });
    expect(line(id)!.buys).toHaveLength(1);
    expect(line(id)!.buys![0]!.rc).toBeUndefined();
    expect(spent()).toBe(850);
  });
  it('replaces a receipt tick when the checkbox is turned off', () => {
    const id = setup();
    apply(receipt('2026-11-03', 400), id);
    apply(receipt('2026-11-20', 450), id, { [id]: false });
    expect(line(id)!.buys).toBeUndefined();
    expect(spent()).toBe(450);
  });
  it('adds nothing when the same receipt is applied again, with or without its money', () => {
    const id = setup();
    apply(receipt('2026-11-03', 400), id);
    apply(receipt('2026-11-20', 450), id);
    const before = structuredClone(line(id));
    apply(receipt('2026-11-20', 450), id);
    const plan = withoutReceiptMoney(planFor(receipt('2026-11-20', 450), id));
    applyPlan(plan, MK, st(), undefined, '2026-11-20');
    expect(line(id)).toEqual(before);
  });
  it('leaves an item alone when the receipt date is already a closed receipt purchase', () => {
    const id = setup();
    apply(receipt('2026-11-03', 400), id);
    apply(receipt('2026-11-20', 450), id);
    const before = structuredClone(line(id));
    const again = apply(receipt('2026-11-03', 400), id);
    expect(again.plan.repeats?.[id]).toMatchObject({ kind: 'skip', ask: true });
    expect(again.plan.items).toBe(0);
    expect(again.plan.moves).toEqual([]);
    expect(again.done).toBe(0);
    expect(line(id)).toEqual(before);
  });
  it('also skips it after Ran out, when no purchase is open', () => {
    const id = setup();
    apply(receipt('2026-11-03', 400), id);
    st().setGroceryHave(MK, id, false);
    expect(apply(receipt('2026-11-03', 400), id).done).toBe(0);
    expect(line(id)!.got).toBeUndefined();
    expect(spent()).toBe(400);
  });
  it('records a same-day receipt after Ran out when the checkbox is turned on, and Undo takes it back', () => {
    const id = setup();
    apply(receipt('2026-11-03', 400), id);
    st().setGroceryHave(MK, id, false);
    const before = structuredClone(line(id));
    expect(Object.keys(before!)).toEqual(['buys']); // Ran out leaves no open stamp, so the row has nothing to name as kept
    expect(planFor(receipt('2026-11-03', 450), id).repeats?.[id]).toEqual({ kind: 'skip', ask: true });
    const a = apply(receipt('2026-11-03', 450), id, { [id]: true });
    expect(a.done).toBe(1);
    expect(line(id)!.buys).toHaveLength(1);
    expect(line(id)).toMatchObject({ got: true, rc: true, at: '2026-11-03', cents: 450 });
    expect(spent()).toBe(850);
    restoreSnapshot(a.snap, st());
    expect(line(id)).toEqual(before);
    expect(spent()).toBe(400);
    apply(receipt('2026-11-03', 450), id, { [id]: true });
    const ticked = structuredClone(line(id));
    apply(receipt('2026-11-03', 450), id); // scanned again with the box as it starts
    expect(line(id)).toEqual(ticked);
    expect(spent()).toBe(850);
  });
  it('closes a purchase of another date and adds this one when the box is on for a date already recorded', () => {
    const id = setup();
    apply(receipt('2026-11-03', 400), id);
    apply(receipt('2026-11-20', 450), id);
    expect(apply(receipt('2026-11-03', 410), id, { [id]: true }).done).toBe(1);
    expect(line(id)!.buys).toHaveLength(2);
    expect(spent()).toBe(1260);
  });
  it('adds an older receipt applied after a newer one, and the newer one again adds nothing', () => {
    const id = setup();
    apply(receipt('2026-11-20', 450), id);
    apply(receipt('2026-11-03', 400), id);
    expect(spent()).toBe(850);
    expect(apply(receipt('2026-11-20', 450), id).done).toBe(0);
    expect(spent()).toBe(850);
  });
  it('replaces without asking on the same date, and when the line or the receipt has no date', () => {
    const id = setup();
    st().setGroceryGot(MK, id, true, '2026-11-20T08:00');
    expect(planFor(receipt('2026-11-20', 450), id).repeats).toBeUndefined();
    expect(planFor(receipt(undefined, 450), id).repeats).toBeUndefined();
  });
  it('gives the new purchase the receipt store and the usual split, and leaves the closed one its own', () => {
    const id = setup();
    st().addGroceryStore('Aldi');
    apply(receipt('2026-11-03', 400, 'Aldi'), id, undefined, 'Aldi');
    const second = apply(receipt('2026-11-20', 450, 'Aldi'), id, undefined, 'Aldi');
    expect(second.plan.moves).toHaveLength(1); // compared with the usual store, not the old line's
    expect(line(id)!.store).toBe('Aldi');
    expect(line(id)!.buys![0]!.store).toBe('Aldi');
  });
  it('Undo puts the line back exactly, with its earlier purchases', () => {
    const id = setup();
    apply(receipt('2026-11-03', 400), id);
    apply(receipt('2026-11-10', 420), id);
    const before = structuredClone(line(id));
    const { snap } = apply(receipt('2026-11-20', 450), id);
    expect(line(id)!.buys).toHaveLength(2);
    restoreSnapshot(snap, st());
    expect(line(id)).toEqual(before);
  });
  it('leaves an item with 20 closed purchases unchanged', () => {
    const id = setup();
    for (let d = 1; d <= 21; d++) apply(receipt(`2026-11-${String(d).padStart(2, '0')}`, 100), id);
    expect(line(id)!.buys).toHaveLength(20);
    const before = structuredClone(line(id));
    const last = apply(receipt('2026-11-25', 100), id);
    expect(last.plan.repeats?.[id]).toMatchObject({ kind: 'full' });
    expect(last.done).toBe(0);
    expect(line(id)).toEqual(before);
  });
  it('ticks the item plainly when it was unticked after the plan was made', () => {
    const id = setup();
    apply(receipt('2026-11-03', 400), id);
    const plan = planFor(receipt('2026-11-20', 450), id);
    st().setGroceryGot(MK, id, false);
    expect(applyPlan(plan, MK, st(), undefined, '2026-11-20')).toBe(1);
    expect(line(id)).toMatchObject({ got: true, rc: true, at: '2026-11-20', cents: 450 });
    expect(line(id)!.buys).toBeUndefined();
  });
  it('writes nothing while the store is blocked', () => {
    const id = setup();
    apply(receipt('2026-11-03', 400), id);
    const plan = planFor(receipt('2026-11-20', 450), id);
    const before = structuredClone(line(id));
    const blocked = st().blocked;
    useAppStore.setState({ blocked: () => true });
    try { expect(applyPlan(plan, MK, st(), undefined, '2026-11-20')).toBe(0); } finally { useAppStore.setState({ blocked }); }
    expect(line(id)).toEqual(before);
  });
});
