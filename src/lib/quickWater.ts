import { validOz } from './water.js';

/* Quick water chips on a day's Hydration card (brief quick-water-supplement-log). Pure logic: which chips show, the remembered usual size and how an Undo finds the drink it added. The usual size lives in localStorage (this device only, no synced field). */

export const USUAL_KEY = 'ironlog:quickWaterUsual';
export const DEFAULT_USUAL_OZ = 16;
export const OTHER_CHIP_OZ = [8, 24] as const; // the two sizes after the usual one

export interface WaterChip { oz: number; usual: boolean; text: string }

const num = (oz: number) => `${Math.round(oz * 10) / 10}`;

/** The chips in order: the usual size first ("+16 oz your usual"), then 8 and 24 oz when they differ. "Other" is drawn by the component and opens the drink sheet. */
export function waterChips(usual: number | null | undefined): WaterChip[] {
  const u = usual != null && validOz(Number(usual)) ? Math.round(Number(usual) * 10) / 10 : DEFAULT_USUAL_OZ;
  const rest = OTHER_CHIP_OZ.filter(o => o !== u);
  return [{ oz: u, usual: true, text: `+${num(u)} oz your usual` }, ...rest.map(oz => ({ oz, usual: false, text: `+${num(oz)} oz` }))];
}

/** Chips show on today and on past days; a day ahead logs no drinks (the drink sheet says so). */
export const showWaterChips = (day: string, today: string) => day <= today;

export function readUsual(): number | null {
  try { const n = Number(localStorage.getItem(USUAL_KEY)); return validOz(n) ? n : null; } catch { return null; }
}
export function writeUsual(oz: number) {
  try { localStorage.setItem(USUAL_KEY, String(oz)); } catch { /* storage blocked: the usual size is just not kept */ }
}

/** The size to remember as the usual after an amount is typed in the drink sheet's "Other amount" box: the amount as logged (one decimal), or null when it is not a valid size. */
export function usualFromTyped(raw: string | number): number | null {
  const n = Number(raw);
  return raw !== '' && validOz(n) ? Math.round(n * 10) / 10 : null;
}

/** Remembers a typed amount as the usual size (the drink sheet's Other amount box, after the drink was logged); returns the size kept, or null when the amount is not valid and nothing is saved. */
export function rememberTypedUsual(raw: string | number): number | null {
  const u = usualFromTyped(raw);
  if (u != null) writeUsual(u);
  return u;
}

/** The index of the drink a chip tap added, or null when the day's drinks are no longer as that tap left them (another device synced, a drink added by hand): Undo then does nothing. */
export function undoWaterIndex(list: readonly number[] | undefined, left: string): number | null {
  const l = list ?? [];
  return l.length > 0 && l.join() === left ? l.length - 1 : null;
}
