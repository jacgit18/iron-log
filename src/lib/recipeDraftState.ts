import type { Recipe, RecipeIngredient } from '../types.ts';
import type { RecipeDraftEvent } from '../shared/recipeDraft.js';
import type { Resolve } from './ingredientsClient.js';
import { countedText, failureText, fillNumbers, type Filled } from './recipeFill.js';

// The recipe draft card's pure state (brief recipe-draft, ADR 205): how a draft's lines become ingredient rows, what the card shows while and after Fill nutrition prices it, and the recipe that Save to Recipes
// writes. Numbers come only from `fillNumbers` over the matched USDA rows; a card that could not be priced has no numbers and still saves. Nothing here fetches or stores.

/** What the card knows about its numbers: being worked out, found, answered with nothing countable, or not available (offline, over the limit, down). */
export type Price =
  | { s: 'pricing' }
  | { s: 'done'; filled: Filled }
  | { s: 'none' }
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
  return filled ? { s: 'done', filled } : { s: 'none' };
}

/** The card's one line under the name about its numbers. */
export function priceLine(price: Price | undefined, tried: boolean): string {
  if (price?.s === 'pricing') return 'Working out the numbers…';
  if (price?.s === 'done') return `Estimated from USDA, per serving · ${countedText(price.filled.est.of, price.filled.est.n)}`;
  if (price?.s === 'none') return 'No ingredient line could be counted, so there are no numbers. You can still save it.';
  if (price?.s === 'failed') return `${failureText(price.reason, price.retryAfterSec)} You can still save it.`;
  return tried ? 'The numbers are not worked out yet.' : '';
}

/** Whether the card offers to work the numbers out: a draft that was tried before (a restored conversation, or an answer that never arrived) or that failed, and is not being worked out now. A cap or an offline answer is offered again too: the person decides when to spend another fill. A `none` answer is not: the lines were just judged uncountable, so another fill would spend one of the 5 a day on the same answer. */
export const canPrice = (price: Price | undefined, tried: boolean): boolean => price?.s !== 'pricing' && price?.s !== 'done' && price?.s !== 'none' && (tried || price?.s === 'failed');

/** The line after Save to Recipes. `withNumbers` is what the Save tap saw (null when this card was not on screen then, for example after a reload); the live `price` is the fallback, and with neither known the line says nothing about numbers. */
export function savedLine(withNumbers: boolean | null, price: Price | undefined): string {
  const priced = withNumbers ?? (price ? price.s === 'done' : null);
  return `Saved to Recipes${priced === false ? ', without numbers' : ''}. You can change it there.`;
}

/** The recipe Save to Recipes writes: a custom recipe (category Other, no source), the lines as ingredient rows, the steps, the servings and, when the card was priced, the numbers per serving with the Estimated mark. */
export function recipeFromDraft(event: RecipeDraftEvent, price: Price | undefined): Omit<Recipe, 'id'> {
  const filled = price?.s === 'done' ? price.filled : null;
  return {
    n: event.name, cat: 'other', ing: event.lines.map(ingredientOf), steps: [...event.steps], servings: event.servings,
    ...(event.minutes ? { minutes: event.minutes } : {}),
    ...(filled ? { kcal: filled.kcal, p: filled.p, ...(filled.c !== undefined ? { c: filled.c } : {}), ...(filled.f !== undefined ? { f: filled.f } : {}), ...(filled.micro ? { micro: filled.micro } : {}), est: filled.est } : {}),
  };
}

/** "570 kcal · 42 g protein · 52 g carbs · 18 g fat" for the card (carbs and fat only when found). */
export const numbersLine = (f: Filled): string => [`${f.kcal} kcal`, `${f.p} g protein`, ...(f.c !== undefined ? [`${f.c} g carbs`] : []), ...(f.f !== undefined ? [`${f.f} g fat`] : [])].join(' · ');
