import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';

// Brief grocery-not-food: the add form and the Edit row's patch carry the flag.
let useAppStore: typeof import('./useAppStore.js').useAppStore; const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
beforeEach(async () => {
  clearStorage();
  const { normGrocery } = await import('../lib/grocery.js');
  useAppStore.setState({ grocery: normGrocery(null), groceryMonths: {}, recipes: [] });
  st().addGroceryStore('Aldi');
});
const find = (n: string) => st().grocery.items.find(i => i.n === n);

describe('nonFood through the grocery store', () => {
  it('an item added with the tick is flagged, one without is not', () => {
    expect(st().addGroceryItem({ n: 'Dish soap', store: 'Aldi', qty: '1', price: '', every: false, nonFood: true })).toBeNull();
    expect(st().addGroceryItem({ n: 'Rice', store: 'Aldi', qty: '1', price: '', every: false })).toBeNull();
    expect(find('Dish soap')?.nonFood).toBe(true);
    expect('nonFood' in find('Rice')!).toBe(false);
  });
  it('the patch sets and clears it', () => {
    st().addGroceryItem({ n: 'Rice', store: 'Aldi', qty: '1', price: '', every: false });
    const id = find('Rice')!.id;
    expect(st().updateGroceryItem(id, { nonFood: true })).toBeNull();
    expect(find('Rice')?.nonFood).toBe(true);
    expect(st().updateGroceryItem(id, { nonFood: false })).toBeNull();
    expect('nonFood' in find('Rice')!).toBe(false);
  });
});
