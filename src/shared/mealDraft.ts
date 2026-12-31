import type { Recipe } from '../types.ts';
import { MAX_DIET_NAME } from './diet.js';

// The assistant's meal draft (brief meal-assistant-draft, ADR 196): the model finds the person's own saved foods by name and proposes a meal made only of them. The draft is a list of
// saved-food ids with amounts and nothing else: no calorie, protein or other number crosses this seam in either direction, so the totals can only come from the saved foods (the
// page builds each line with `lineFromFood` and Combine foods adds it up). Pure and shared by the server (which checks what the model sent) and the page (which checks what it got).

/** The most foods one draft holds (the Combine foods limit, `MAX_PLATE_PARTS`). */
export const MAX_DRAFT_LINES = 10;
export const MAX_NOT_SAVED = 6;
/** Name words one lookup may carry, and the foods one word returns. */
export const MAX_FIND_WORDS = 6;
export const MAX_MATCHES = 8;
const MAX_WORD = 40;
const MAX_NOT_SAVED_NAME = 60;
/** How far back a draft may put a meal (the tool says "today or up to 7 days back"). */
export const MAX_DAYS_BACK = 7;
export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export interface MealDraftLine { id: string; amount: number }
export interface MealDraftEvent {
  lines: MealDraftLine[];
  /** The model's name for the meal; the sheet shows it in its name field. */
  name?: string;
  slot?: MealSlot;
  /** YYYY-MM-DD, today or up to 7 days back. */
  day?: string;
  /** Foods it could not match, as the person said them. */
  notSaved: string[];
}

/** What a lookup tells the model about one saved food: the id to use, the name, what one amount counts, the usual amount. No numbers. */
export interface FoodFact { id: string; name: string; unit: string; usual: number; needsNumbers?: true }
export interface FoodMatches { word: string; matches: FoodFact[] }

const NONE_UNIT = 'none (servings)';
const stem = (w: string): string => { const s = w.toLowerCase().trim(); return s.length > 3 && s.endsWith('s') ? s.slice(0, -1) : s; };

/** One saved food as the model may see it (never a calorie or protein figure). */
export function foodFact(r: Pick<Recipe, 'id' | 'n' | 'unit' | 'usual' | 'kcal' | 'p'>): FoodFact {
  return { id: r.id, name: r.n, unit: r.unit ?? NONE_UNIT, usual: r.usual ?? 1, ...(r.kcal === undefined || r.p === undefined ? { needsNumbers: true as const } : {}) };
}

/** The lookup tool: for each of up to 6 words, up to 8 saved foods whose name contains it (singular, case ignored). `shown` is every id returned, so a draft can be checked against it. */
export function findSavedFoods(recipes: readonly Recipe[], rawWords: unknown): { results: FoodMatches[]; shown: string[] } {
  const words = (Array.isArray(rawWords) ? rawWords : []).filter((w): w is string => typeof w === 'string').map(w => w.slice(0, MAX_WORD)).filter(w => stem(w).length >= 2).slice(0, MAX_FIND_WORDS);
  const shown: string[] = [];
  const results = words.map(word => {
    const k = stem(word);
    const matches = recipes.filter(r => r.n.toLowerCase().includes(k)).slice(0, MAX_MATCHES).map(r => { shown.push(r.id); return foodFact(r); });
    return { word, matches };
  });
  return { results, shown };
}

const roundHalf = (n: number): number => Math.round(n * 2) / 2;
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const dayNumber = (d: string): number => Date.parse(`${d}T00:00:00Z`) / 86_400_000;

/** What the model's `propose_meal` input becomes: only ids a lookup showed in this question, each once, amounts rounded to the nearest 0.5 and kept between 0.5 and 100, at most 10 lines, a day not in the future and not more than 7 days back.
 *  `dropped` counts the lines that were not kept; `event` is null when no line was (no card is made). ADR 133 pattern: an id the model was not shown never gets through. */
export function cleanMealDraft(raw: unknown, shown: ReadonlySet<string>, today: string): { event: MealDraftEvent | null; dropped: number } {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const items = Array.isArray(o.items) ? o.items : [];
  const lines: MealDraftLine[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    const rec = it && typeof it === 'object' ? (it as Record<string, unknown>) : null;
    const id = rec?.food_id;
    if (typeof id !== 'string' || !shown.has(id) || seen.has(id) || typeof rec?.amount !== 'number' || !Number.isFinite(rec.amount)) continue;
    const amount = roundHalf(rec.amount);
    if (amount < 0.5 || amount > 100 || lines.length >= MAX_DRAFT_LINES) continue;
    seen.add(id);
    lines.push({ id, amount });
  }
  const dropped = items.length - lines.length;
  if (!lines.length) return { event: null, dropped };
  const name = typeof o.name === 'string' ? o.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_DIET_NAME) : '';
  const slot = MEAL_SLOTS.find(s => s === o.slot);
  const day = isDay(o.day) && isDay(today) && dayNumber(o.day) <= dayNumber(today) && dayNumber(o.day) >= dayNumber(today) - MAX_DAYS_BACK ? o.day : undefined;
  const notSaved = (Array.isArray(o.notSaved) ? o.notSaved : []).filter((s): s is string => typeof s === 'string').map(s => s.replace(/\s+/g, ' ').trim().slice(0, MAX_NOT_SAVED_NAME)).filter(Boolean).slice(0, MAX_NOT_SAVED);
  return { event: { lines, ...(name ? { name } : {}), ...(slot ? { slot } : {}), ...(day ? { day } : {}), notSaved }, dropped };
}

/** The same shape read back from a stream line or a kept conversation, field by field; anything else is null (the turn's text stays, the card does not). */
export function readMealEvent(raw: unknown): MealDraftEvent | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.lines) || o.lines.length < 1 || o.lines.length > MAX_DRAFT_LINES) return null;
  const lines: MealDraftLine[] = [];
  for (const l of o.lines) {
    const r = l && typeof l === 'object' ? (l as Record<string, unknown>) : null;
    if (!r || typeof r.id !== 'string' || !r.id || r.id.length > 100 || typeof r.amount !== 'number' || !(r.amount >= 0.5 && r.amount <= 100)) return null;
    lines.push({ id: r.id, amount: r.amount });
  }
  const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, MAX_DIET_NAME) : undefined;
  const slot = MEAL_SLOTS.find(s => s === o.slot);
  const day = isDay(o.day) ? o.day : undefined;
  const notSaved = (Array.isArray(o.notSaved) ? o.notSaved : []).filter((s): s is string => typeof s === 'string').map(s => s.slice(0, MAX_NOT_SAVED_NAME)).slice(0, MAX_NOT_SAVED);
  return { lines, ...(name ? { name } : {}), ...(slot ? { slot } : {}), ...(day ? { day } : {}), notSaved };
}
