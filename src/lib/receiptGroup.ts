import type { ReceiptLine } from '../shared/receipt.js';
import { money } from './grocery.js';
import { splitCents as packsOf } from './groceryReceipt.js';

/* ---------- Receipt: merge repeated lines (brief receipt-merge-lines). The review sheet shows one row for lines that carry the same receipt text; the plan and the totals
   still work on the original lines, so merging changes what the sheet shows and what a new item is prefilled with, nothing that is written. Pure. ---------- */

/** One sheet row: the receipt lines (by index into `receipt.lines`) that share a text, and their sums. A row of one line is an ordinary line. */
export interface ReceiptRow { key: string; text: string; lines: number[]; qty: number; grossCents: number; discountCents: number; netCents: number; packs: number[] }

/** The text two lines must share to be one row: trimmed, spaces collapsed, case folded. */
export const textKey = (text: string): string => text.trim().replace(/\s+/g, ' ').toLowerCase();

const lineNet = (l: ReceiptLine) => l.grossCents - l.discountCents;
const packCount = (l: ReceiptLine) => (Number.isInteger(l.qty) && l.qty >= 1 ? l.qty : 1);

/** A line that may join another: sold by count and with a price. A weighed line (`unit` set) is never merged, because its quantity is a weight and its price is for that weight, so two of
 *  them are two purchases, not two packs; a line with no price (a return or an unattached discount) cannot be matched at all. */
const mergeable = (l: ReceiptLine) => !l.unit && l.grossCents > 0;

const readable = (l: ReceiptLine) => textKey(l.text) !== 'unreadable';

/** For each line, the index of the first line that is the same product: the same receipt text, or, for a line whose name could not be read, the same item code as exactly one
 *  readable name. Two different names under one code stay apart: a code can be misread or shared (variable-weight items), and joining them would teach one item the other's name. */
function products(lines: readonly ReceiptLine[]): number[] {
  const names = new Map<string, Set<string>>(), first = new Map<string, number>();
  for (const l of lines) if (l.code && readable(l)) names.set(l.code, (names.get(l.code) ?? new Set()).add(textKey(l.text)));
  const key = (l: ReceiptLine, i: number): string => {
    if (readable(l)) return `t:${textKey(l.text)}`;
    const own = l.code ? names.get(l.code) : undefined;
    return own?.size === 1 ? `t:${[...own][0]!}` : l.code && !own ? `c:${l.code}` : `i:${i}`;
  };
  return lines.map((l, i) => {
    const k = key(l, i);
    if (!first.has(k)) first.set(k, i);
    return first.get(k)!;
  });
}

/** The receipt's lines as rows, in receipt order: mergeable lines of one product and the same match (not the same price) become one row at the place of the first; a row's text key listed in `separate` stays as its lines. */
export function groupLines(lines: readonly ReceiptLine[], separate: ReadonlySet<string> = new Set()): ReceiptRow[] {
  const rows: ReceiptRow[] = [];
  const open = new Map<string, ReceiptRow>();
  const of = products(lines);
  // lines the scan matched to different items (or one matched, one not) are not the same item: they stay rows of their own
  const groups = lines.map((l, i) => `${of[i]}\u0000${l.matchId ?? ''}`);
  // a row goes by a name one of its own lines prints, never by another row's, and a row with no readable name has a key of its own
  const names = new Map<string, string>(), firsts = new Map<string, number>();
  lines.forEach((l, i) => { const g = groups[i]!; if (!firsts.has(g)) firsts.set(g, i); if (readable(l) && !names.has(g)) names.set(g, l.text); });
  lines.forEach((l, i) => {
    const group = groups[i]!, own = names.get(group), name = own ?? l.text, key = own === undefined ? `unreadable#${firsts.get(group)}` : textKey(own);
    const into = mergeable(l) && !separate.has(key) ? open.get(group) : undefined;
    if (into) {
      into.lines.push(i);
      into.qty = Math.round((into.qty + l.qty) * 100) / 100;
      into.grossCents += l.grossCents; into.discountCents += l.discountCents; into.netCents += lineNet(l);
      into.packs.push(...packsOf(lineNet(l), packCount(l)));
      return;
    }
    const row: ReceiptRow = { key, text: separate.has(key) ? l.text : name, lines: [i], qty: l.qty, grossCents: l.grossCents, discountCents: l.discountCents, netCents: lineNet(l), packs: l.unit || l.grossCents <= 0 ? [] : packsOf(lineNet(l), packCount(l)) };
    rows.push(row);
    if (mergeable(l)) open.set(group, row);
  });
  return rows;
}

/** Lines of one product (the same text or item code): when the scan matched only some of them, and all to one item, the rest take that match. */
export function shareMatches(lines: readonly ReceiptLine[]): ReceiptLine[] {
  const of = products(lines);
  const found = new Map<number, Set<string>>();
  lines.forEach((l, i) => { if (l.matchId) found.set(of[i]!, (found.get(of[i]!) ?? new Set()).add(l.matchId)); });
  return lines.map((l, i) => {
    const ids = found.get(of[i]!);
    return !l.matchId && l.grossCents > 0 && ids?.size === 1 ? { ...l, matchId: [...ids][0]! } : l;
  });
}

/** Saved choices made when a merged row's lines were still rows of their own (an older draft): every line of a row takes its first chosen item, so what Apply writes is what the row shows. */
export function alignChoices<C extends { itemId: string | null }>(rows: readonly ReceiptRow[], choices: readonly C[]): C[] {
  const out = [...choices];
  for (const row of rows) {
    const chosen = row.lines.map(i => choices[i]!).find(c => c.itemId) ?? choices[row.lines[0]!]!;
    for (const i of row.lines) out[i] = chosen;
  }
  return out;
}

/** The row as one receipt line, for what reads a line (the Add to list form's starting values): the sums, the first line's text. */
export const rowAsLine = (row: ReceiptRow, lines: readonly ReceiptLine[]): ReceiptLine => ({ ...lines[row.lines[0]!]!, text: row.text, qty: row.qty, grossCents: row.grossCents, discountCents: row.discountCents });

/** The small note under a merged row: "$8.99 each" when every pack cost the same, else each pack's own price. Nothing for a row of one line. */
export function mergeNote(row: ReceiptRow): string {
  if (row.lines.length < 2 || !row.packs.length) return '';
  if (row.packs.every(p => p === row.packs[0])) return `${money(row.packs[0]!)} each`;
  return `${row.packs.length} packs, each at its own price: ${row.packs.map(money).join(' + ')}`;
}
