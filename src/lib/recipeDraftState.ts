import type { BodyEntry, Cfg, DietEntry, Recipe, RecipeCategory, RecipeIngredient } from '../types.ts';
import { nutritionDay } from '../shared/assistantNutrition.js';
import { normDietCfg } from '../shared/diet.js';
import { cleanUsual } from '../shared/recipes.js';
import type { RecipeDraftEvent } from '../shared/recipeDraft.js';
import type { Resolve } from './ingredientsClient.js';
import { countedLines, countedText, failureText, fillNumbers, type Filled } from './recipeFill.js';

// The recipe draft card's pure state (brief recipe-draft, ADR 205): how a draft's lines become ingredient rows, what the card shows while and after Fill nutrition prices it, and the recipe that Save to Recipes
// writes. Numbers come only from `fillNumbers` over the matched USDA rows; a card that could not be priced has no numbers and still saves. Nothing here fetches or stores.

/** What the card knows about its numbers: being worked out, found, answered with nothing countable, or not available (offline, over the limit, down). */
export type Price =
  | { s: 'pricing' }
  | { s: 'done'; filled: Filled; /** Lines that should have counted and did not. */ missed?: string[] }
  | { s: 'none'; missed?: string[] }
  | { s: 'failed'; reason: 'offline' | 'cap' | 'unavailable'; retryAfterSec: number | null };

// A leading amount: a number or fraction (optionally a range or a mixed number) with an optional unit, written as a person does ("2", "400 g", "1 1/2 cups", "½ tsp").
const NUM = String.raw`(?:\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?|\d+\s*\/\s*\d+|[½¼¾⅓⅔⅛])`;
const UNIT = String.raw`(?:kg|g|mg|ml|l|oz|lbs?|cups?|tbsp|tsp|tablespoons?|teaspoons?|cloves?|slices?|cans?|tins?|pinch(?:es)?|handfuls?|pieces?|sticks?|bunch(?:es)?|sprigs?|fillets?)`;
const LEAD = new RegExp(`^(${NUM}(?:\\s+(?:\\d+\\s*\\/\\s*\\d+|[½¼¾⅓⅔⅛]))?(?:\\s*${UNIT}\\b)?)\\s+(\\S.*)$`, 'i');
const MAX_AMT = 40, MAX_NAME = 80;

/** One draft line as an ingredient row: the leading amount ("400 g") in `amt` and the rest in `n`, so Recipes shows it as the recipe form does. A line with no leading amount, or too long for the rows, stays whole in `n` (cut at 80); the text Fill nutrition reads is the same line either way. */
export function ingredientOf(line: string): RecipeIngredient {
  const t = line.replace(/\s+/g, ' ').trim();
  const m = LEAD.exec(t);
  if (m && m[1]!.length <= MAX_AMT && m[2]!.length <= MAX_NAME) return { n: m[2]!.trim(), amt: m[1]!.trim() };
  return { n: t.slice(0, MAX_NAME).trim() };
}

/** The price a Fill answer gives the draft: its numbers per serving when any line counted, `none` when none did, or the plain reason it failed. Never throws, never a number of the model's. */
export function priceFromResolve(res: Resolve, event: Pick<RecipeDraftEvent, 'servings'>): Price {
  if (!res.ok) return { s: 'failed', reason: res.reason, retryAfterSec: res.reason === 'cap' ? res.retryAfterSec : null };
  const filled = fillNumbers(res.lines, new Set(), event.servings);
  const counted = new Set(countedLines(res.lines));
  const missed = res.lines.flatMap((m, i) => (m.status === 'skip' || counted.has(i) ? [] : [m.line]));
  const named = missed.length ? { missed } : {};
  return filled ? { s: 'done', filled, ...named } : { s: 'none', ...named };
}

/** The card's one line under the name about its numbers. */
export function priceLine(price: Price | undefined, tried: boolean, unit?: string): string {
  if (price?.s === 'pricing') return 'Working out the numbers…';
  if (price?.s === 'done') return `Estimated from USDA, per ${unit ?? 'serving'} · ${countedText(price.filled.est.of, price.filled.est.n)}`;
  if (price?.s === 'none') return 'No ingredient line could be counted, so there are no numbers. You can still save it.';
  if (price?.s === 'failed') return `${failureText(price.reason, price.retryAfterSec)} You can still save it.`;
  return tried ? 'The numbers are not worked out yet.' : '';
}

/** Whether the card offers to work the numbers out: a draft that was tried before and has no answer here (a restored conversation, or an answer that never arrived), or whose fill failed (offline, over the limit, down: no fill was spent). Never after an answer, even one that counted nothing: one fill per draft. */
export const canPrice = (price: Price | undefined, tried: boolean): boolean => (price === undefined && tried) || price?.s === 'failed';

/** The line after Save to Recipes. `withNumbers` is what the Save tap saw (null when this card was not on screen then, for example after a reload); the live `price` is the fallback, and with neither known the line says nothing about numbers. */
export function savedLine(withNumbers: boolean | null, price: Price | undefined): string {
  const priced = withNumbers ?? (price ? price.s === 'done' : null);
  return `Saved to Recipes${priced === false ? ', without numbers' : ''}. You can change it there.`;
}

// A sauce, a rub, a drink or a dessert is not something eaten for its protein: no amount is suggested for them.
const NOT_FOR_PROTEIN: readonly RecipeCategory[] = ['sauces', 'seasonings', 'drinks', 'dessert'];
/** The most a suggestion names; past it the recipe is not a way to get that protein, so nothing is said. */
const MAX_SUGGESTED = 24;

/** How many pieces (or servings) give about a third of the day's protein target: whole ones when the recipe counts in pieces, halves otherwise. Null with no target, no protein, or a category nobody eats for protein. Worked out here, never by the model. */
export function suggestUsual(event: Pick<RecipeDraftEvent, 'cat' | 'unit'>, protein: number, target: number | null): number | null {
  if (!target || target <= 0 || !(protein > 0) || (event.cat && NOT_FOR_PROTEIN.includes(event.cat))) return null;
  const raw = target / 3 / protein;
  const n = event.unit ? Math.max(1, Math.round(raw)) : Math.max(0.5, Math.round(raw * 2) / 2);
  return n <= MAX_SUGGESTED ? n : null;
}

/** An amount typed in the card's box, to the nearest half and inside 0.5 to 99; null for anything else. */
export function typedUsual(text: string): number | null {
  const n = Number(text.trim().replace(',', '.'));
  if (!text.trim() || !Number.isFinite(n)) return null;
  const half = Math.round(n * 2) / 2;
  return half >= 0.5 && half <= 99 ? half : null;
}

/** Today's protein target and what is left of it (what was eaten and what is planned taken off), from the app's own day figures. */
export function proteinToday(i: { cfg: Pick<Cfg, 'diet' | 'bwGoal'>; entries: readonly DietEntry[]; recipes: readonly Recipe[]; body: readonly BodyEntry[]; today: string }): { target: number | null; left: number | null } {
  const day = nutritionDay({ ...i, cfg: { diet: normDietCfg(i.cfg.diet, i.today), bwGoal: i.cfg.bwGoal } });
  if ('error' in day) return { target: null, left: null };
  return { target: day.targets.protein, left: day.left?.protein ?? null };
}

/** The recipe Save to Recipes writes: a custom recipe (no source) in the draft's category (Other without one), the lines as ingredient rows (a saved-food line keeps its link while that food is still here), the steps, the servings, the unit, the usual amount and, when the card was priced, the numbers per serving with the Estimated mark. A link has no amount of the part's unit, so the part's numbers never replace the priced ones. */
export function recipeFromDraft(event: RecipeDraftEvent, price: Price | undefined, opts: { usual?: number | null; recipes?: readonly Pick<Recipe, 'id'>[] } = {}): Omit<Recipe, 'id'> {
  const filled = price?.s === 'done' ? price.filled : null;
  const usual = cleanUsual(opts.usual ?? event.usual);
  const here = new Set((opts.recipes ?? []).map(r => r.id));
  const ing = event.lines.map((l, i) => { const rid = event.links?.find(k => k.i === i)?.id; return { ...ingredientOf(l), ...(rid && here.has(rid) ? { rid } : {}) }; });
  return {
    n: event.name, cat: event.cat ?? 'other', ing, steps: [...event.steps], servings: event.servings,
    ...(event.unit ? { unit: event.unit, ...(event.plural ? { plural: event.plural } : {}) } : {}),
    ...(usual !== null ? { usual } : {}),
    ...(event.minutes ? { minutes: event.minutes } : {}),
    ...(filled ? { kcal: filled.kcal, p: filled.p, ...(filled.c !== undefined ? { c: filled.c } : {}), ...(filled.f !== undefined ? { f: filled.f } : {}), ...(filled.micro ? { micro: filled.micro } : {}), est: filled.est } : {}),
  };
}

/** "570 kcal · 42 g protein · 52 g carbs · 18 g fat" for the card (carbs and fat only when found). */
export const numbersLine = (f: Filled): string => [`${f.kcal} kcal`, `${f.p} g protein`, ...(f.c !== undefined ? [`${f.c} g carbs`] : []), ...(f.f !== undefined ? [`${f.f} g fat`] : [])].join(' · ');
