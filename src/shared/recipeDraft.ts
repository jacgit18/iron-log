import { MAX_LINE } from './ingredientMatch.js';
import { cleanUsual, isUnit, MAX_RECIPE_ID, MAX_RECIPE_NAME, RECIPE_CATEGORIES } from './recipes.js';
import type { RecipeCategory } from '../types.ts';

// The assistant's recipe draft (brief recipe-draft, ADR 205): the model writes a new recipe from a sentence ("a high-protein chicken and rice bowl for two"): a name, how many it serves, ingredient lines
// written as a person would ("2 chicken breasts, 400 g"), a few steps and optionally the minutes. It never supplies a number about the food: the card works the per-serving numbers out from USDA rows with the
// existing Fill nutrition path (ADR 133), and this cleaner removes anything that reads as a calorie or nutrient claim before the card is drawn. Pure and shared by the server (which checks what the model sent)
// and the page (which checks what it got). Writes nothing.

export const MAX_DRAFT_INGREDIENTS = 20;
export const MAX_DRAFT_STEPS = 8;
export const MAX_DRAFT_SERVINGS = 24;
/** A step is short on purpose: the card is a draft the person checks, not a source. */
export const MAX_DRAFT_STEP = 300;

/** The categories a draft may pick: every one but ready-made food, which is something you buy and cannot be priced from lines. */
export const DRAFT_CATEGORIES: readonly RecipeCategory[] = RECIPE_CATEGORIES.filter(c => c !== 'ready');
/** At most this many recipe drafts answer one question (wings and their glaze). */
export const MAX_RECIPE_DRAFTS = 2;
// A serving counted in these is no unit of its own: the app already says "portion".
const NO_UNIT = /^(?:servings?|portions?|people|persons?)$/i;

export interface RecipeDraftEvent {
  name: string;
  /** Whole servings, 1 to 24: the numbers the card finds are divided by this. */
  servings: number;
  /** Ingredient lines as a person writes them; each is sent to Fill nutrition as it stands. */
  lines: string[];
  steps: string[];
  minutes?: number;
  cat?: RecipeCategory;
  /** What one serving is when the recipe is counted in pieces ("wing"), and its plural. */
  unit?: string;
  plural?: string;
  /** How many the person said they usually eat (never worked out by the model). */
  usual?: number;
  /** Lines that are one of the person's saved foods: the line's position and that food's id. */
  links?: { i: number; id: string }[];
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
const FILLER = /^[\s~≈,;.\-–—]*(?:(?:about|approx|approximately|roughly|around|only|total|per serving|a serving|per portion|each)[\s,;.\-–—]*)*$/i;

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
export function cleanRecipeDraft(raw: unknown, shown?: ReadonlySet<string>): { event: RecipeDraftEvent | null; dropped: number } {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const strs = (v: unknown): string[] => (Array.isArray(v) ? v : []).filter((s): s is string => typeof s === 'string');
  const name = withoutClaims(typeof o.name === 'string' ? o.name : '').slice(0, MAX_RECIPE_NAME).trim();
  const rawServings = typeof o.servings === 'number' && Number.isFinite(o.servings) ? Math.round(o.servings) : 0;
  const servings = Math.min(MAX_DRAFT_SERVINGS, rawServings);
  // A line is a string, or `{ text, food_id }` from the model. A food id counts only when the lookup showed it (`shown`); a kept draft carries its links apart and they are read back as they are.
  const given = (Array.isArray(o.lines) ? o.lines : []).flatMap((l): { text: string; id?: unknown }[] => (typeof l === 'string' ? [{ text: l }] : l && typeof l === 'object' && typeof (l as { text?: unknown }).text === 'string' ? [{ text: (l as { text: string }).text, id: (l as { food_id?: unknown }).food_id }] : []));
  const kept = !shown && Array.isArray(o.links) ? (o.links as unknown[]) : [];
  for (const k of kept) { const x = k as { i?: unknown; id?: unknown } | null; if (x && typeof x.i === 'number' && given[x.i]) given[x.i]!.id = x.id; }
  const rawLines = given.map(g => g.text), rawSteps = strs(o.steps);
  const usable = (id: unknown): id is string => typeof id === 'string' && id.length > 0 && id.length <= MAX_RECIPE_ID && (!shown || shown.has(id));
  const withIds = given.map(g => ({ text: withoutClaims(g.text, false).slice(0, MAX_LINE).trim(), id: g.id })).filter(g => g.text);
  const all = withIds.map(g => g.text);
  const lines = all.slice(0, MAX_DRAFT_INGREDIENTS);
  const stepsAll = rawSteps.map(s => withoutClaims(s).slice(0, MAX_DRAFT_STEP).trim()).filter(Boolean);
  const steps = stepsAll.slice(0, MAX_DRAFT_STEPS);
  const links = withIds.slice(0, MAX_DRAFT_INGREDIENTS).flatMap((g, i) => (usable(g.id) ? [{ i, id: g.id }] : []));
  const cat = DRAFT_CATEGORIES.find(c => c === o.cat || c === o.category);
  const word = (v: unknown): string => { const s = typeof v === 'string' ? squeeze(v).toLowerCase() : ''; return isUnit(s) && !NO_UNIT.test(s) ? s : ''; };
  const unit = rawServings > MAX_DRAFT_SERVINGS ? '' : word(o.unit), plural = unit ? word(o.plural) : '';
  const usual = rawServings > MAX_DRAFT_SERVINGS ? null : cleanUsual(o.usual); // more pieces than the card holds: a serving is no longer one piece, so no unit and no count of them
  const dropped = rawLines.length - lines.length + rawSteps.length - steps.length;
  if (!name || servings < 1 || !lines.length) return { event: null, dropped: rawLines.length + rawSteps.length };
  const minutes = typeof o.minutes === 'number' && Number.isFinite(o.minutes) && Math.round(o.minutes) >= 1 && Math.round(o.minutes) <= 1440 ? Math.round(o.minutes) : undefined;
  return { event: { name, servings, lines, steps, ...(minutes ? { minutes } : {}), ...(cat ? { cat } : {}), ...(unit ? { unit } : {}), ...(plural ? { plural } : {}), ...(usual !== null ? { usual } : {}), ...(links.length ? { links } : {}), extra: all.length - lines.length }, dropped };
}

/** The same shape read back from a stream line or a kept conversation, cleaned again field by field; anything else is null (the turn's text stays, the card does not). */
export function readRecipeEvent(raw: unknown): RecipeDraftEvent | null {
  const { event } = cleanRecipeDraft(raw);
  if (!event) return null;
  const extra = raw && typeof raw === 'object' && typeof (raw as Record<string, unknown>).extra === 'number' ? (raw as Record<string, number>).extra : 0;
  return { ...event, extra: Number.isInteger(extra) && extra >= 0 && extra <= 200 ? extra : 0 };
}
