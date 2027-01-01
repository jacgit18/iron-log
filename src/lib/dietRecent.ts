import type { DietEntry, FoodType, Recipe } from '../types.ts';
import { cleanGrams as cleanDietGrams, cleanKcal, cleanProtein } from '../shared/diet.js';
import { withMicro } from '../shared/foodMicro.js';
import { cleanGrams, scaleFood, type FoodHit } from '../shared/foods.js';
import { hasMacros, roomOn } from './dietLog.js';
import { suggestNow } from './dietSuggest.js';
import type { Food } from './foodMacros.js';

/* ---------- Recent and favorites before a Find food search (briefs nutrition-quick-log, add-food-menu): the foods you reach for most, as chips. Pure; the strip calls this. ---------- */

/** The most chips the strip shows. */
export const QUICK_MAX = 8;

export interface QuickItem { id: string; n: string; fav: boolean }

/** The chips: your own foods and recipes that have calories and protein, starred ones first, then the rest by the day they were last logged (newest first). A recipe never logged is
 *  offered only when starred. Within a group, the day logged breaks the order, then the name. At most `limit`; empty when nothing qualifies. */
export function quickItems(entries: readonly DietEntry[], recipes: readonly Recipe[], limit = QUICK_MAX): QuickItem[] {
  const last = new Map<string, string>(); // recipe id -> newest day it was logged
  for (const e of entries) if (e.from && (last.get(e.from) ?? '') < e.d) last.set(e.from, e.d);
  const ok = recipes.filter(r => hasMacros(r) && !r.from?.startsWith('c:') && (r.fav || last.has(r.id)));
  const byRecent = (a: Recipe, b: Recipe) => (last.get(b.id) ?? '').localeCompare(last.get(a.id) ?? '') || a.n.localeCompare(b.n);
  return [...ok.filter(r => r.fav).sort(byRecent), ...ok.filter(r => !r.fav).sort(byRecent)].slice(0, limit).map(r => ({ id: r.id, n: r.n, fav: !!r.fav }));
}

/** What the list before any typing shows (brief add-food-menu): the foods suggested for this hour, then recent and favorites. `full` is a day with no room left. Suggestions are for today only: 'now' means today's clock, so an earlier day gets none. */
export function findStart(entries: DietEntry[], recipes: readonly Recipe[], day: string, today: string, hour: number): { full: boolean; suggested: Food[]; items: QuickItem[] } {
  if (!roomOn(entries, day)) return { full: true, suggested: [], items: [] };
  return { full: false, suggested: day === today ? suggestNow(entries, hour, today) : [], items: quickItems(entries, recipes) };
}

/** A scanned product eaten as `grams` of it, as the ready-made food to create (its numbers are for that amount: one portion) and the numbers to log; null for grams outside 1 to 5000 or numbers
 *  an entry can't hold. */
export function scanFoodDraft(hit: FoodHit, grams: number, type: FoodType): (Pick<DietEntry, 'kcal' | 'p' | 'c' | 'f' | 'micro'> & { recipe: Omit<Recipe, 'id'> }) | null {
  const g = cleanGrams(grams);
  if (g === null) return null;
  const s = scaleFood(hit, g);
  const kcal = cleanKcal(s.kcal), p = cleanProtein(s.p);
  if (kcal === null || p === null) return null;
  const c = s.c === undefined ? null : cleanDietGrams(s.c), f = s.f === undefined ? null : cleanDietGrams(s.f);
  const nums = { kcal, p, ...(c !== null ? { c } : {}), ...(f !== null ? { f } : {}) };
  const n = (hit.brand ? `${hit.name} (${hit.brand})` : hit.name).replace(/\s+/g, ' ').trim().slice(0, 80);
  // The ready-made food (a recipe) keeps the amounts too (brief recipes-vitamins-minerals), so logging it again from Recipes carries them.
  return { ...nums, ...withMicro(s.micro), recipe: { n, cat: 'ready', type, ing: [], steps: [], ...nums, ...withMicro(s.micro), note: `From a barcode scan: the numbers are for ${g} g.` } };
}

/** The ready-made food already saved under `name` (case-blind), or undefined: a product scanned again is logged under it instead of being saved twice. */
export const existingReady = (recipes: readonly Recipe[], name: string): Recipe | undefined => recipes.find(r => r.cat === 'ready' && r.n.toLowerCase() === name.trim().toLowerCase());
