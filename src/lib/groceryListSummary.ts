import { money } from './grocery.js';

/** The line above a grocery list (brief grocery-one-details): how many rows are on screen, and for Shopping and Bought what they come to. It follows the store chip and search. */
export function getSummaryText(count: number, cents: number): string {
  return `${count} to get${cents ? ` · ${money(cents)}` : ''}`;
}

export function boughtSummaryText(count: number, cents: number): string {
  return `${count} bought${cents ? ` · ${money(cents)}` : ''}`;
}

/** Which words a month's line gets: Bought and a past month say what was paid (`done`), this month what is still to get, a future month what is planned. */
export function monthSummaryText(bought: boolean, off: number, planned: { count: number; got: number; cents: number }, done: { count: number; got: number; paid: number }): string {
  if (bought) return boughtSummaryText(done.count, done.paid);
  if (off === 0) return getSummaryText(planned.count, planned.cents);
  const { count, got, cents } = off < 0 ? { ...done, cents: done.paid } : planned;
  return `${got}/${count} bought${cents ? ` · ${money(cents)}` : ''}`;
}

export function editSummaryText(count: number, have: number): string {
  return `${count} ${count === 1 ? 'item' : 'items'}${count ? ` · ${have} you have` : ''}`;
}
