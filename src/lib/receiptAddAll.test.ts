import { describe, expect, it } from 'vitest';
import type { ReceiptLine } from '../shared/receipt.js';
import type { GroceryItem } from '../types.ts';
import { NEW_STORE, type Choice } from './groceryReceipt.js';
import { MAX_ITEMS } from './grocery.js';
import { groupLines } from './receiptGroup.js';
import { addAllText, addableCount, showAddAll, stageAllUnmatched, undoAddAll } from './receiptAddAll.js';

const line = (text: string, grossCents: number, extra: Partial<ReceiptLine> = {}): ReceiptLine => ({ text, qty: 1, grossCents, discountCents: 0, matchId: null, ...extra });
const none = (n: number): Choice[] => Array.from({ length: n }, () => ({ itemId: null, include: false }));
const item = (n: string, store = ''): GroceryItem => ({ id: `i-${n}`, n, store, qty: 1, cents: null, every: true, out: false } as GroceryItem);
const ids = () => { let k = 0; return () => `new:${++k}`; };
const run = (lines: ReceiptLine[], over: Partial<Parameters<typeof stageAllUnmatched>[0]> = {}) => {
  const rows = groupLines(lines);
  return stageAllUnmatched({ rows, lines, choices: none(lines.length), receiptStore: undefined, stores: [], pickedStore: '', newStore: null, listItems: [], staged: [], nextId: ids(), ...over });
};

describe('stageAllUnmatched', () => {
  it('stages every priced unmatched row with the form defaults', () => {
    const r = run([line('ZEVIA SODA 12PK', 899, { discountCents: 100 }), line('EGGS LRG', 500, { qty: 2 })]);
    expect(r.added.map(x => [x.id, x.n, x.cents, x.qty])).toEqual([['new:1', 'Zevia soda 12pk', 799, 1], ['new:2', 'Eggs lrg', 250, 2]]);
    expect(r.picks.map(p => p.lines)).toEqual([[0], [1]]);
    expect(r.skipped).toEqual([]);
  });
  it('leaves a matched row alone, whether or not it is ticked', () => {
    const lines = [line('EGGS', 500), line('RICE', 300), line('MILK', 400)];
    const choices: Choice[] = [{ itemId: 'i-Eggs', include: true }, { itemId: 'i-Rice', include: false }, { itemId: null, include: false }];
    const r = run(lines, { choices, listItems: [item('Eggs'), item('Rice')] });
    expect(r.added.map(x => x.n)).toEqual(['Milk']);
  });
  it('skips a row with no price, and points a name already on the list or staged by hand at that item', () => {
    const lines = [line('RETURN', 0), line('EGGS', 500), line('MILK', 400), line('milk', 410, { qty: 1 }), line('RICE', 300)];
    const r = run(lines, { listItems: [item('Eggs')], staged: [{ id: 'new:9', n: 'Rice', store: '', qty: 1, cents: 300 }] });
    expect(r.added.map(x => x.n)).toEqual(['Milk']);
    expect(r.skipped.map(s => [s.text, s.reason])).toEqual([['RETURN', 'no price']]);
    expect(r.picks.map(p => [p.id, p.lines])).toEqual([['i-Eggs', [1]], ['new:1', [2, 3]], ['new:9', [4]]]);
    expect(r.attached).toEqual([{ line: 1, id: 'i-Eggs' }, { line: 4, id: 'new:9' }]);
  });
  it('makes one item for a merged row', () => {
    const r = run([line('EGGS', 500), line('EGGS', 500), line('MILK', 400)]);
    expect(r.added.map(x => [x.n, x.qty])).toEqual([['Eggs', 2], ['Milk', 1]]);
    expect(r.picks[0]!.lines).toEqual([0, 1]);
  });
  it('puts a row on the new store and marks it, or on Anywhere when there is none', () => {
    const lines = [line('EGGS', 500), line('MILK', 400)];
    expect(run(lines, { receiptStore: 'Aldi', newStore: 'Aldi' }).added.every(x => x.store === 'Aldi' && x.atNew === true)).toBe(true);
    expect(run(lines).added.every(x => x.store === '' && x.atNew === true)).toBe(true);
    expect(run(lines, { receiptStore: 'Costco', stores: ['Costco'] }).added.every(x => x.store === 'Costco')).toBe(true);
    expect(NEW_STORE).toBeTruthy();
  });
  it('stops at the list cap and says so', () => {
    const full = Array.from({ length: MAX_ITEMS - 1 }, (_, i) => item(`x${i}`));
    const r = run([line('EGGS', 500), line('MILK', 400), line('RICE', 300)], { listItems: full });
    expect(r.added.map(x => x.n)).toEqual(['Eggs']);
    expect(r.skipped.map(s => s.reason)).toEqual(['list full', 'list full']);
  });
});

describe('showAddAll and addableCount', () => {
  it('needs two priced unmatched rows', () => {
    const lines = [line('A', 100), line('B', 0), line('C', 100)];
    const rows = groupLines(lines);
    expect(addableCount(rows, none(3))).toBe(2);
    expect(showAddAll(rows, none(3))).toBe(true);
    expect(showAddAll(rows, [{ itemId: 'x', include: true }, ...none(2)])).toBe(false);
    expect(showAddAll(groupLines([line('A', 100)]), none(1))).toBe(false);
  });
});

describe('undoAddAll', () => {
  it('removes only the items of one press and frees only their rows', () => {
    const staged = [{ id: 'new:1', n: 'Mine', store: '', qty: 1, cents: 1 }, { id: 'new:2', n: 'A', store: '', qty: 1, cents: 1 }, { id: 'new:3', n: 'B', store: '', qty: 1, cents: 1 }];
    const choices: Choice[] = [{ itemId: 'new:1', include: true }, { itemId: 'new:2', include: true }, { itemId: 'new:3', include: true }, { itemId: 'i-Eggs', include: true }];
    const r = undoAddAll(['new:2', 'new:3'], staged, choices);
    expect(r.staged.map(x => x.id)).toEqual(['new:1']);
    expect(r.choices).toEqual([{ itemId: 'new:1', include: true }, { itemId: null, include: false }, { itemId: null, include: false }, { itemId: 'i-Eggs', include: true }]);
  });
});

describe('undoAddAll on lines matched to an item already there', () => {
  it('frees only the lines this press matched', () => {
    const choices: Choice[] = [{ itemId: 'i-Eggs', include: true }, { itemId: 'i-Eggs', include: true }, { itemId: 'i-Rice', include: true }];
    const attached = [{ line: 1, id: 'i-Eggs' }, { line: 2, id: 'i-Eggs' }]; // line 2 was re-pointed since
    expect(undoAddAll([], [], choices, attached).choices).toEqual([choices[0], { itemId: null, include: false }, choices[2]]);
  });
});

describe('addAllText', () => {
  it('counts what was added and each reason for a skip', () => {
    expect(addAllText({ added: [], skipped: [] })).toBe('Nothing was added.');
    const a = [{ id: 'n', n: 'x', store: '', qty: 1, cents: 1 }];
    expect(addAllText({ added: a, skipped: [] })).toBe('Added 1 new item (saved when you press Apply).');
    expect(addAllText({ added: [...a, ...a], skipped: [{ text: 'a', reason: 'no price' }, { text: 'b', reason: 'list full' }, { text: 'c', reason: 'list full' }] }))
      .toBe('Added 2 new items (saved when you press Apply). 3 skipped: 1 with no price, 2 left out because the list is full.');
    expect(addAllText({ added: [], skipped: [], attached: [{ line: 1, id: 'i' }, { line: 4, id: 'j' }] })).toBe('Matched 2 lines to items already on your list.');
    expect(addAllText({ added: a, skipped: [], attached: [{ line: 1, id: 'n' }] })).toBe('Added 1 new item (saved when you press Apply).');
  });
});
