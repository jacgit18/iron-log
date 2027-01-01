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

/** For each line, the index of the first line that is the same product: the same receipt text, or the same item code. A line whose name could not be read joins by code only. */
function products(lines: readonly ReceiptLine[]): number[] {
  const up = lines.map((_, i) => i);
  const root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i]!)));
  const first = new Map<string, number>();
  lines.forEach((l, i) => {
    for (const key of [readable(l) ? `t:${textKey(l.text)}` : '', l.code ? `c:${l.code}` : '']) {
      if (!key) continue;
      const j = first.get(key);
      if (j === undefined) { first.set(key, i); continue; }
      const a = root(i), b = root(j);
      up[Math.max(a, b)] = Math.min(a, b);
    }
  });
  return lines.map((_, i) => root(i));
}

/** The name a product goes by: the first of its lines that could be read. */
const namesOf = (lines: readonly ReceiptLine[], of: readonly number[]): Map<number, string> => {
  const out = new Map<number, string>();
  lines.forEach((l, i) => { if (readable(l) && !out.has(of[i]!)) out.set(of[i]!, l.text); });
  return out;
};

/** The receipt's lines as rows, in receipt order: mergeable lines of one product and the same match (not the same price) become one row at the place of the first; a row's text key listed in `separate` stays as its lines. */
export function groupLines(lines: readonly ReceiptLine[], separate: ReadonlySet<string> = new Set()): ReceiptRow[] {
  const rows: ReceiptRow[] = [];
  const open = new Map<string, ReceiptRow>();
  const of = products(lines), names = namesOf(lines, of);
  lines.forEach((l, i) => {
    const name = names.get(of[i]!) ?? l.text, key = textKey(name);
    const group = `${of[i]}\u0000${l.matchId ?? ''}`; // lines the scan matched to different items (or one matched, one not) are not the same item: they stay rows of their own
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
