import { MAX_DIET_NAME, cleanPartAmount, cleanPartKcal, cleanProtein } from '../shared/diet.js';
import { NUTRIENT_KEYS } from '../shared/nutrientKeys.js';
import type { Micro } from '../shared/foodMicro.js';
import type { DietEntry, DietPart, Recipe } from '../types.ts';
import { MAX_PLATE_PARTS, linesFromParts, partOf, type PlateLine } from './plateTotals.js';

/* ---------- An add-on on a logged item (brief meal-addon): "Add a food" opens Combine foods in Edit mode on an entry already logged. A single entry becomes the sheet's first line at its logged amount, with its numbers as logged;
   a combined entry opens as it is. Save writes the same entry in place (same id), so a ticked card stays ticked. Pure: nothing here knows what a food is. ---------- */

/** What identifies an entry's stored content: the fields Combine foods writes. Two reads of an unchanged entry give the same text. */
export const entrySig = (e: Pick<DietEntry, 'd' | 'n' | 'kcal' | 'p' | 'c' | 'f' | 's' | 'micro' | 'est' | 'parts' | 'x' | 'from'>): string => JSON.stringify([e.d, e.n, e.kcal, e.p, e.c, e.f, e.s, e.micro, e.est, e.parts, e.x, e.from]);

/** Whether the entry changed since the sheet opened on `opened` (another tab or device, Less or More), or was deleted. */
export const changedSince = (opened: DietEntry, now: DietEntry | undefined): boolean => !now || entrySig(opened) !== entrySig(now);

const scaleMicro = (m: Micro, by: number): Micro => Object.fromEntries(NUTRIENT_KEYS.filter(k => m[k] !== undefined).map(k => [k, m[k]! * by]));

/** The lines the sheet opens with for an entry: its parts as they are, or for a single entry one line at its logged amount (`x`, else one) with the numbers it was logged with. The food's unit and limit come back when the saved food still exists; a food that was deleted is marked `gone`, an entry with no food behind it is not. Null when the entry cannot be a part (an amount outside 0.1 to 100 or numbers that do not fit one). */
export function addOnSeed(entry: DietEntry, recipes: readonly Recipe[]): PlateLine[] | null {
  if (entry.parts?.length) return linesFromParts(entry.parts, recipes);
  const q = cleanPartAmount(entry.x ?? 1), kcal = cleanPartKcal(entry.kcal), p = cleanProtein(entry.p);
  if (q === null || kcal === null || p === null) return null;
  const part: DietPart = { n: entry.n.slice(0, MAX_DIET_NAME), ...(entry.from ? { from: entry.from } : {}), q, kcal, p, ...(entry.c !== undefined ? { c: entry.c } : {}), ...(entry.f !== undefined ? { f: entry.f } : {}) };
  const line = linesFromParts([part], recipes)[0]!;
  if (!entry.from) delete line.gone; // a typed entry has no food behind it, so there is nothing "removed"
  delete line.micro; delete line.est;
  if (entry.micro) { line.micro = scaleMicro(entry.micro, 1 / q); if (entry.est) line.est = true; } // the entry's own vitamins and minerals, as logged (the saved food may have changed since)
  return partOf(line) ? [line] : null;
}

/** Whether the entry offers Add a food: a combined entry with room for one more part, or a single entry that can be a part. */
export const canAddOn = (entry: DietEntry, recipes: readonly Recipe[]): boolean => (entry.parts?.length ? entry.parts.length < MAX_PLATE_PARTS : addOnSeed(entry, recipes) !== null);

/** Whether the name follows the foods: a single entry still named as its saved food (or typed with no food behind it) takes "A with B"; a name the person changed, or a combined entry's name, stays. */
export function nameFollowsFoods(entry: Pick<DietEntry, 'n' | 'from' | 'parts'>, recipes: readonly Recipe[]): boolean {
  if (entry.parts?.length) return false;
  const food = entry.from ? recipes.find(r => r.id === entry.from) : undefined;
  return !food || food.n === entry.n;
}

/** The line after Save: "Added Milk to Cereal." (two added: "Milk and Honey"), or "Saved Cereal." when nothing was added. */
export function addedText(was: Pick<DietEntry, 'n' | 'parts'>, lines: readonly Pick<PlateLine, 'n'>[], now: string): string {
  const before = was.parts?.length ?? 1, added = lines.slice(before).map(l => l.n);
  if (!added.length) return `Saved ${now}.`;
  return `Added ${added.length === 1 ? added[0] : `${added.slice(0, -1).join(', ')} and ${added[added.length - 1]}`} to ${was.n}.`;
}
