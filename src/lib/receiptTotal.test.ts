import { describe, expect, it } from 'vitest';
import type { ReceiptLine } from '../shared/receipt.js';
import type { Grocery, GroceryItem, GroceryMonth } from '../types.ts';
import { planReceipt, stagedAt, twinsOf, withTwins, type Choice, type Staged } from './groceryReceipt.js';
import { tally } from './grocery.js';
import { stageAllUnmatched } from './receiptAddAll.js';
import { alignChoices, groupLines, shareMatches } from './receiptGroup.js';
import { unfiledText } from './receiptApplyLabel.js';
import { looksNonFood } from './nonFoodGuess.js';

// The owner's BJ's receipt (brief receipt-total-and-lines): subtotal 757.44 + tax 9.19 - 16.75 credit = 749.88 paid.
const RAW = 'WF JASMINE:2799,VEG OIL:1379,COKE VAR 7.5:2249,DEPOSIT:150,LSSR EVL POP:699,P SPRING WAT:949,DEPOSIT:240,COMBOCOOKIES:1099,WF LIMES:499,BJ LAUNDRY:1699,BJS LFE:1199,RTSSRIE CHKN:699,PARMASAN:1149,BC AVO CHIP:1598:2,CHOMP SBC 12:1999,CHOMPS 12CT:1999,DUBLINER:1299,PEPPER:999,WF BACON:1649,FZ CHEESCAKE:2199,WF CF EGGS:958:2,FRZ FRUIT:3058:2,FE SPINACH:699,ASPARAGUS:1199,COUNTRY TIME:1249,LISTERINE:1399,WLCH WHT GRP:1429,IRISH SPRING:1149,ORANGE JUICE:799,GRATEDCHEESE:1549,JB BCK RB:1806,FTF ABF TRKY:1549,GB 80:2495,BEEF CHUCK:3895,BEEF CHUCK:3101,WHLSNPPR:2499,STICK BUTTER:2698:2,ANGEL SWEET:799,2630CT SHRMP:1749,STRIP STEAKS:4315,WF CHCKN WNG:1950,ADOBO 28 OZ:599,BEEF CHUCK:3063,WF LEMONS:379,WFPRD THGHS:1457,WFPRD THGHS:1457,WF CHCKN WNG:1894';
const line = (text: string, grossCents: number, qty = 1, matchId: string | null = null): ReceiptLine => ({ text, qty, grossCents, discountCents: 0, matchId });
const lines = RAW.split(',').map(s => { const [t, c, q] = s.split(':'); return line(t!, Number(c), Number(q ?? 1)); });
const receipt = { lines, taxCents: 919, subtotalCents: 75744, totalCents: 76663, rewardsCents: 1675 };
const g = { items: [], stores: ["BJ's"] } as unknown as Grocery;

/** What the month shows after the planned writes, for items that are all new. */
function spent(staged: readonly Staged[], choices: readonly Choice[], r = receipt) {
  const plan = planReceipt(r, choices, [], "BJ's", staged);
  const items = staged.map((x): GroceryItem => ({ id: x.id, n: x.n, store: x.store, qty: x.qty, cents: x.cents, every: true, out: false }));
  const m: GroceryMonth = { lines: {}, pulled: [] };
  for (const s of plan.steps) if (s.kind !== 'tax') m.lines[s.id] = s.kind === 'single' ? { got: true, qty: s.qty, cents: s.cents } : { got: true, prices: s.prices };
  if (plan.taxStore) m.tax = { [plan.taxStore]: r.taxCents };
  if (plan.creditStore) m.credit = { [plan.creditStore]: plan.credit };
  return tally(items, m).spent;
}
const addAll = (pickedStore: string) => {
  let k = 0;
  const r = stageAllUnmatched({ rows: groupLines(lines), lines, choices: lines.map(() => ({ itemId: null, include: false })), receiptStore: undefined, stores: g.stores, pickedStore, newStore: null, listItems: [], staged: [], nextId: () => `new:${++k}` });
  return { staged: r.added, choices: lines.map((_, i): Choice => { const p = r.picks.find(x => x.lines.includes(i)); return { itemId: p?.id ?? null, include: !!p }; }) };
};

describe('the month spend equals what was paid', () => {
  it('has lines that add up to the printed subtotal', () => expect(lines.reduce((a, l) => a + l.grossCents, 0)).toBe(75744));
  it.each(['', "BJ's"])('with the store picked as %j when Add all was pressed', picked => {
    const a = addAll(picked);
    expect(spent(a.staged.map(x => stagedAt(x, "BJ's")), a.choices)).toBe(74988);
  });
  it('takes a coupon tied to no item off too', () => {
    const r = { lines: [line('EGGS', 500), line('COUPON', -100)], taxCents: 0, subtotalCents: 400, totalCents: 400, rewardsCents: 0 };
    const staged: Staged[] = [{ id: 'new:1', n: 'Eggs', store: "BJ's", qty: 1, cents: 500 }];
    expect(spent(staged, [{ itemId: 'new:1', include: true }, { itemId: null, include: false }], r)).toBe(400);
    expect(planReceipt(r, [], [], null).credit).toBe(0); // no store, nowhere to file it
  });
});

describe('repeated lines', () => {
  it('share a match when only one of them was matched, unless the text was unreadable or two items are in play', () => {
    expect(shareMatches([line('WINGS', 100, 1, 'a'), line('wings', 200)]).map(l => l.matchId)).toEqual(['a', 'a']);
    expect(shareMatches([line('WINGS', 100, 1, 'a'), line('WINGS', 200, 1, 'b'), line('WINGS', 300)])[2]!.matchId).toBeNull();
    expect(shareMatches([line('unreadable', 100, 1, 'a'), line('unreadable', 200)])[1]!.matchId).toBeNull();
  });
  it('gives an older draft\'s unmatched line the item its merged row shows', () => {
    const rows = groupLines([line('WINGS', 100, 1, 'a'), line('WINGS', 200, 1, 'a')]);
    expect(alignChoices(rows, [{ itemId: null, include: false }, { itemId: 'a', include: true }])).toEqual([{ itemId: 'a', include: true }, { itemId: 'a', include: true }]);
  });
  it('points a staged item that became a twin of a listed one at it', () => {
    const listed: GroceryItem[] = [{ id: 'i1', n: 'Eggs', store: "BJ's", qty: 1, cents: null, every: true, out: false }];
    const staged: Staged[] = [{ id: 'new:1', n: 'eggs', store: '', qty: 1, cents: 5, atNew: true }];
    const twins = twinsOf(staged.map(x => stagedAt(x, "BJ's")), listed);
    expect(twins).toEqual({ 'new:1': 'i1' });
    expect(withTwins([{ itemId: 'new:1', include: true }], twins)[0]!.itemId).toBe('i1');
    expect(twinsOf(staged, listed)).toEqual({});
  });
});

describe('no store, and deposits', () => {
  it('says what will not be counted', () => {
    expect(unfiledText(null, 919, 1675)).toBe('No store is picked, so tax $9.19 and discounts $16.75 will not be counted');
    expect(unfiledText("BJ's", 919, 1675)).toBe('');
    expect(unfiledText(null, 0, 0)).toBe('');
  });
  it('a bottle deposit is not a food', () => expect(looksNonFood('Deposit')).toBe(true));
});
