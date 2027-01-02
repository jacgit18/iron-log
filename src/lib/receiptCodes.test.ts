import { describe, expect, it } from 'vitest';
import { cleanReceipt, cleanReceiptAnswer, type ReceiptLine } from '../shared/receipt.js';
import { groupLines, rowAsLine, shareMatches } from './receiptGroup.js';

// Brief receipt-total-and-lines, PR B: lines of one item code combine, and a count is checked against its "2 @ price".
const line = (text: string, grossCents: number, code?: string, matchId: string | null = null): ReceiptLine => ({ text, qty: 1, grossCents, discountCents: 0, matchId, ...(code ? { code } : {}) });
const apart = line('ADOBO 28 OZ', 599, '4133103843');

describe('item codes', () => {
  const lines = [line('WF CHCKN WNG', 1950, '20619400000'), apart, line('unreadable', 1894, '20619400000')];
  it('combines two lines of one code though one name was not read, and keeps the readable name', () => {
    const rows = groupLines(lines);
    expect(rows.map(r => [r.text, r.qty, r.netCents])).toEqual([['WF CHCKN WNG', 2, 3844], ['ADOBO 28 OZ', 1, 599]]);
    expect(rowAsLine(rows[0]!, lines).text).toBe('WF CHCKN WNG');
    expect(groupLines([lines[2]!, apart, lines[0]!])[0]!.text).toBe('WF CHCKN WNG');
  });
  it('shares the match across the code', () => {
    expect(shareMatches([line('WF CHCKN WNG', 1950, '20619400000', 'w'), lines[2]!])[1]!.matchId).toBe('w');
  });
  it('never splits lines of one text, and never joins two unreadable lines without a code', () => {
    expect(groupLines([line('BEEF CHUCK', 100, '980081'), line('BEEF CHUCK', 200, '20008100000')])).toHaveLength(1);
    expect(groupLines([line('unreadable', 100), line('unreadable', 200)])).toHaveLength(2);
  });
  it('keeps two names under one code apart, and gives an unreadable line neither', () => {
    const two = [line('APPLES', 100, '4000'), line('PEARS', 200, '4000', 'p'), line('unreadable', 300, '4000')];
    expect(groupLines(two).map(r => r.text)).toEqual(['APPLES', 'PEARS', 'unreadable']);
    expect(shareMatches(two).map(l => l.matchId)).toEqual([null, 'p', null]);
  });
  it('does not lend its name to an unreadable line matched to another item', () => {
    expect(groupLines([line('WINGS', 100, '4000', 'a'), line('unreadable', 200, '4000', 'b')]).map(r => r.text)).toEqual(['WINGS', 'unreadable']);
  });
  it('gives every unreadable row a key of its own', () => {
    const keys = groupLines([line('unreadable', 100), line('unreadable', 200)]).map(r => r.key);
    expect(new Set(keys).size).toBe(2);
  });
  it('splits the row back when asked', () => expect(groupLines(lines, new Set(['wf chckn wng']))).toHaveLength(3));
});

describe('the count', () => {
  const read = (l: Record<string, unknown>) => { const r = cleanReceipt({ lines: [{ text: 'X', ...l }] }, new Set()); return r.kind === 'ok' ? r.receipt.lines[0]! : null; };
  it('stands when it agrees with the unit price, or there is none', () => {
    expect(read({ qty: 2, each: 799, total: 1598 })!.qty).toBe(2);
    expect(read({ qty: 2, total: 1598 })!.qty).toBe(2);
    expect(read({ qty: 2.5, unit: 'lb', each: 400, total: 1000 })!.qty).toBe(2.5);
  });
  it('is set right when it contradicts the unit price', () => {
    expect(read({ qty: 1, each: 799, total: 1598 })!.qty).toBe(2);
    expect(read({ qty: 2, each: 799, total: 1950 })!.qty).toBe(1); // another item's "2 @" row
  });
  it('allows for a unit price rounded to the cent, and reads a code sent as a number', () => {
    expect(read({ qty: 6, each: 167, total: 1000 })!.qty).toBe(6);
    expect(read({ qty: 1, each: 167, total: 500 })!.qty).toBe(3);
    expect(read({ total: 100, code: 20619400000 })!.code).toBe('20619400000');
  });
  it('keeps a code that is digits and it survives the app\u2019s second check', () => {
    expect(read({ total: 100, code: '20619400000' })!.code).toBe('20619400000');
    expect('code' in read({ total: 100, code: 'AB12' })!).toBe(false);
    const again = cleanReceiptAnswer({ result: { kind: 'ok', receipt: { lines: [line('X', 100, '12345')] } } }, new Set());
    expect(again.kind === 'ok' && again.receipt.lines[0]!.code).toBe('12345');
  });
});
