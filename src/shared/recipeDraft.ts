import { MAX_LINE } from './ingredientMatch.js';
import { MAX_RECIPE_NAME } from './recipes.js';

// The assistant's recipe draft (brief recipe-draft, ADR 205): the model writes a new recipe from a sentence ("a high-protein chicken and rice bowl for two"): a name, how many it serves, ingredient lines
// written as a person would ("2 chicken breasts, 400 g"), a few steps and optionally the minutes. It never supplies a number about the food: the card works the per-serving numbers out from USDA rows with the
// existing Fill nutrition path (ADR 133), and this cleaner removes anything that reads as a calorie or nutrient claim before the card is drawn. Pure and shared by the server (which checks what the model sent)
// and the page (which checks what it got). Writes nothing.

export const MAX_DRAFT_INGREDIENTS = 20;
export const MAX_DRAFT_STEPS = 8;
export const MAX_DRAFT_SERVINGS = 24;
/** A step is short on purpose: the card is a draft the person checks, not a source. */
export const MAX_DRAFT_STEP = 300;

export interface RecipeDraftEvent {
  name: string;
  /** Whole servings, 1 to 24: the numbers the card finds are divided by this. */
  servings: number;
  /** Ingredient lines as a person writes them; each is sent to Fill nutrition as it stands. */
  lines: string[];
  steps: string[];
  minutes?: number;
  /** How many lines past the first 20 the model sent (not shown; the card says so). */
  extra: number;
}

const nutrient = '(?:protein|carbs?|carbohydrates?|fats?)';
// A claim is a number directly in front of an energy unit ("450 kcal", "2,000 kJ") or of grams of a nutrient ("40 g protein", "30g of carbs"), or "protein: 40 g". Nothing else is touched: "(14 oz, full fat)" and
// "quinoa (150 g, high in protein)" are food, not claims.
const ENERGY = /[~≈]?\s*\b\d[\d,.]*\s*(?:k?cals?\b|calories?\b|kj\b|kilojoules?\b)/gi;
// Not "30 g protein powder", "20 g fat free yogurt" or "20 g fat-free yogurt": a food, not a claim.
const GRAMS_OF = new RegExp(`[~≈]?\\s*\\b\\d[\\d,.]*\\s*g\\s+(?:of\\s+)?${nutrient}\\b(?![-\\s]*(?:powder|shake|bar|bars|isolate|supplement|scoop|free)\\b)`, 'gi');
const GRAMS_AFTER = /\b(?:protein|carbs?|carbohydrates?|fats?)\s*[:=-]\s*[~≈]?\s*\d[\d,.]*\s*g\b/gi;
// What is left of a bracket once its claim is gone: nothing, or only a filler such as "about" or "per serving".
const FILLER = /^[\s~≈,;.\-–—]*(?:(?:about|approx\.?|approximately|roughly|around|only|total|per serving|a serving|per portion|each)[\s,;.\-–—]*)*$/i;

const squeeze = (s: string): string => s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();

/** The text without any calorie or nutrient claim, whitespace squeezed and dangling punctuation trimmed. A line that is only a claim comes back empty. Inside brackets a claim is always removed; outside, `grams` also removes "40 g protein" style figures (names and steps; an ingredient line keeps them outside brackets since "30 g protein powder" is a food). */
export function withoutClaims(text: string, grams = true): string {
  const strip = (t: string, g: boolean): string => { const e = t.replace(ENERGY, ''); return g ? e.replace(GRAMS_OF, '').replace(GRAMS_AFTER, '') : e; };
  const bracketed = text.replace(/[(\[]([^)\]]*)[)\]]/g, (whole, inner: string) => { const out = strip(inner, true).replace(/[\s,;.\-–—]*(?:about|approx\.?|approximately|roughly|around)\s*$/i, ''); return out === inner ? whole : FILLER.test(out) ? '' : whole.replace(inner, out); });
  const t = strip(bracketed, grams);
  return squeeze(t).replace(/\s+([,.;:])/g, '$1').replace(/^[\s,.;:–—-]+|[\s,;:–—-]+$/g, '').replace(/\(\s*\)|\[\s*\]/g, '').replace(/\s{2,}/g, ' ').trim();
}

/** What the model's `propose_recipe` input becomes: a name (cut at 80), servings a whole number from 1 to 24, 1 to 20 ingredient lines (each cut at 140, claims removed, blanks dropped), up to 8 short steps and minutes from 1 to 1440.
 *  `dropped` counts the lines and steps that were not kept; `event` is null when there is no name, no usable servings or no line (no card is made). The model never supplies a number: any calorie or nutrient figure it wrote is removed. */
export function cleanRecipeDraft(raw: unknown): { event: RecipeDraftEvent | null; dropped: number } {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const strs = (v: unknown): string[] => (Array.isArray(v) ? v : []).filter((s): s is string => typeof s === 'string');
  const name = withoutClaims(typeof o.name === 'string' ? o.name : '').slice(0, MAX_RECIPE_NAME).trim();
  const rawServings = typeof o.servings === 'number' && Number.isFinite(o.servings) ? Math.round(o.servings) : 0;
  const servings = Math.min(MAX_DRAFT_SERVINGS, rawServings);
  const rawLines = strs(o.lines), rawSteps = strs(o.steps);
  const all = rawLines.map(l => withoutClaims(l, false).slice(0, MAX_LINE).trim()).filter(Boolean);
  const lines = all.slice(0, MAX_DRAFT_INGREDIENTS);
  const stepsAll = rawSteps.map(s => withoutClaims(s).slice(0, MAX_DRAFT_STEP).trim()).filter(Boolean);
  const steps = stepsAll.slice(0, MAX_DRAFT_STEPS);
  const dropped = rawLines.length - lines.length + rawSteps.length - steps.length;
  if (!name || servings < 1 || !lines.length) return { event: null, dropped: rawLines.length + rawSteps.length };
  const minutes = typeof o.minutes === 'number' && Number.isFinite(o.minutes) && Math.round(o.minutes) >= 1 && Math.round(o.minutes) <= 1440 ? Math.round(o.minutes) : undefined;
  return { event: { name, servings, lines, steps, ...(minutes ? { minutes } : {}), extra: all.length - lines.length }, dropped };
}

/** The same shape read back from a stream line or a kept conversation, cleaned again field by field; anything else is null (the turn's text stays, the card does not). */
export function readRecipeEvent(raw: unknown): RecipeDraftEvent | null {
  const { event } = cleanRecipeDraft(raw);
  if (!event) return null;
  const extra = raw && typeof raw === 'object' && typeof (raw as Record<string, unknown>).extra === 'number' ? (raw as Record<string, number>).extra : 0;
  return { ...event, extra: Number.isInteger(extra) && extra >= 0 && extra <= 200 ? extra : 0 };
}
