import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';
import { monthKey } from '../lib/grocery.js';
import { ymd } from '../shared/dates.js';

// Brief grocery-still-have: Ran out and Still have it on the real store, with Undo.
type Store = typeof import('./useAppStore.js').useAppStore;
let useAppStore: Store; const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
beforeEach(async () => {
  clearStorage();
  const { normGrocery } = await import('../lib/grocery.js');
  useAppStore.setState({ grocery: normGrocery(null), groceryMonths: {}, removed: null });
});

const MK = monthKey(new Date());
const setup = () => { st().addGroceryItem({ n: 'Rice', store: 'Aldi', qty: '1', price: '3.00', every: true }); const id = st().grocery.items[0]!.id; st().setGroceryHave(MK, id, true); return id; };
const item = () => st().grocery.items[0]!;
const line = (id: string) => st().groceryMonths[MK]?.lines[id];

describe('Ran out', () => {
  it('unticks the item, and Undo ticks it again', () => {
    const id = setup();
    expect(st().ranOutGroceryItem(MK, id)).toBe(true);
    expect(line(id)?.have).toBeUndefined();
    expect(st().removed).toMatchObject({ scope: 'grocerystill', verb: 'Ran out of', text: 'Rice' });
    st().undoRemoved();
    expect(line(id)?.have).toBe(true);
  });
  it('Undo leaves an item bought since as it is', () => {
    const id = setup();
    st().ranOutGroceryItem(MK, id);
    st().setGroceryGot(MK, id, true);
    st().undoRemoved();
    expect(line(id)).toMatchObject({ got: true });
    expect(line(id)?.have).toBeUndefined();
  });
  it('Undo leaves an item bought and run out again since', () => {
    const id = setup();
    st().ranOutGroceryItem(MK, id);
    st().setGroceryGot(MK, id, true);
    st().setGroceryHave(MK, id, false);
    st().undoRemoved();
    expect(line(id)?.have).toBeUndefined();
  });
  it('does nothing for an item that is not ticked Have', () => {
    const id = setup();
    st().setGroceryHave(MK, id, false);
    expect(st().ranOutGroceryItem(MK, id)).toBe(false);
    expect(st().removed).toBeNull();
  });
});

describe('Still have it', () => {
  it('stamps today, keeps the tick, and Undo puts the old value back', () => {
    const id = setup();
    expect(st().keepGroceryItem(MK, id)).toBe(true);
    expect(item().keptAt).toBe(ymd(new Date()));
    expect(line(id)?.have).toBe(true);
    expect(st().removed).toMatchObject({ scope: 'grocerystill', verb: 'Kept', text: 'Rice' });
    st().undoRemoved();
    expect(item().keptAt).toBeUndefined();
    useAppStore.setState(s => ({ grocery: { ...s.grocery, items: s.grocery.items.map(i => ({ ...i, keptAt: '2026-01-05' })) } }));
    st().keepGroceryItem(MK, id);
    st().undoRemoved();
    expect(item().keptAt).toBe('2026-01-05');
  });
  it('survives a reload of the saved catalogue', async () => {
    const id = setup();
    st().keepGroceryItem(MK, id);
    const { normGrocery } = await import('../lib/grocery.js');
    const { LS } = await import('../lib/storage.js');
    expect(normGrocery(LS.get('grocery/main')).items[0]!.keptAt).toBe(ymd(new Date()));
  });
  it('works on an item whose name another item in the store shares', () => {
    const id = setup();
    useAppStore.setState(s => ({ grocery: { ...s.grocery, items: [...s.grocery.items, { ...s.grocery.items[0]!, id: 'rice-2' }] } }));
    expect(st().keepGroceryItem(MK, id)).toBe(true);
    expect(item().keptAt).toBe(ymd(new Date()));
  });
});

describe('blocked while sync is loading', () => {
  it('changes nothing and offers no Undo', () => {
    const id = setup();
    const { blocked } = st();
    useAppStore.setState({ blocked: () => true });
    expect(st().ranOutGroceryItem(MK, id)).toBe(false);
    expect(st().keepGroceryItem(MK, id)).toBe(false);
    useAppStore.setState({ blocked });
    expect(line(id)?.have).toBe(true);
    expect(item().keptAt).toBeUndefined();
    expect(st().removed).toBeNull();
  });
});
