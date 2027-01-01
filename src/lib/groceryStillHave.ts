import { ANYWHERE, usedOneTime } from './grocery.js';
import { buysOf, stampText } from './groceryPurchases.js';
import { nameCmp } from './sort.js';
import { MONTH_RE } from '../shared/grocery.js';
import { MON, parseDate, ymd } from '../shared/dates.js';
import type { Grocery, GroceryMonth } from '../types.ts';

// The "Still have these?" list (brief grocery-still-have): items ticked Have that have not been bought or kept for a long while. A new month copies the ticks
// (ADR 079), so one that ran out and was not bought again would otherwise never return to Shopping. Pure: no store, no screen. All dates are local `YYYY-MM-DD`.

export const STILL_HAVE_DAYS = 60;
export const STILL_HAVE_MAX = 5;

export interface StillHaveRow { id: string; n: string; text: string }
const byRowName = nameCmp<StillHaveRow>(r => r.n, r => r.id);

const dayOf = (s: string) => { const d = parseDate(s); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000; }; // whole calendar days, so a clock change cannot cost one
const monthEnd = (k: string) => { const [y, m] = k.split('-').map(Number); return ymd(new Date(y, m, 0)); };
const monthText = (k: string) => `${MON[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}`;

/** The last purchase of an item in any stored month, open or closed. One with no date of its own counts as the last day of its month (shown later, not sooner). */
function lastBought(months: Record<string, GroceryMonth>, id: string): { date: string; text: (nowYear: number) => string } | null {
  let best: { date: string; text: (nowYear: number) => string } | null = null;
  for (const [k, m] of Object.entries(months)) {
    const l = m.lines[id];
    if (!l || !MONTH_RE.test(k)) continue;
    for (const p of [...buysOf(l), ...(l.got ? [l] : [])]) {
      const day = p.at?.slice(0, 10);
      const date = day ?? monthEnd(k);
      if (!best || date > best.date) best = { date, text: y => (day ? stampText(day, y) : monthText(k)) };
    }
  }
  return best;
}

/** The first month of the current run of ticks: back over the stored months up to this one for as long as the item is ticked Have or bought. A month with no tick
 *  on any item (only a price or count typed ahead) is passed over, as `carryOver` passes it over. */
function runStart(months: Record<string, GroceryMonth>, id: string, nowKey: string): string {
  let start = nowKey;
  const ticked = (k: string) => Object.values(months[k].lines).some(l => l.have || l.got);
  for (const k of Object.keys(months).filter(k => MONTH_RE.test(k) && k <= nowKey && ticked(k)).sort().reverse()) {
    const l = months[k].lines[id];
    if (!l?.have && !l?.got) break;
    start = k;
  }
  return start;
}

/** The rows to ask about in month `nowKey`, oldest first (ties by name), at most STILL_HAVE_MAX. */
export function stillHaveRows(g: Grocery, months: Record<string, GroceryMonth>, nowKey: string, today: string): StillHaveRow[] {
  const month = months[nowKey];
  if (!month) return [];
  const used = usedOneTime(g, months);
  const now = dayOf(today), year = Number(today.slice(0, 4));
  const noLater = (d: string) => (d > today ? today : d);
  const due: (StillHaveRow & { ref: string })[] = [];
  for (const it of g.items) {
    const l = month.lines[it.id];
    if (!l?.have || l.got || used.has(it.id)) continue;
    const bought = lastBought(months, it.id);
    const start = runStart(months, it.id, nowKey);
    const ref = [bought?.date ?? '', it.keptAt ?? '', `${start}-01`].map(noLater).sort().pop()!;
    if (now - dayOf(ref) < STILL_HAVE_DAYS) continue;
    due.push({ id: it.id, n: it.n, ref, text: bought ? `Last bought ${bought.text(year)}` : `Ticked since ${monthText(start)}, no purchase saved` });
  }
  // Items with one name in two stores would read, and name their buttons, the same: those rows say which store.
  const store = new Map(g.items.map(i => [i.id, i.store]));
  const twin = (id: string, n: string) => g.items.some(i => i.id !== id && !used.has(i.id) && i.n.toLowerCase() === n.toLowerCase() && i.store !== store.get(id));
  return due.sort((a, b) => (a.ref === b.ref ? byRowName(a, b) : a.ref < b.ref ? -1 : 1)).slice(0, STILL_HAVE_MAX)
    .map(({ id, n, text }) => ({ id, n: twin(id, n) ? `${n} (${store.get(id) || ANYWHERE})` : n, text }));
}
