// The assistant's chat history (briefs ai-assistant-chat-restyle-history and assistant-history-sync, ADR 210): pure functions so a node test can check them.
// With syncing on a conversation is the document `chats/<id>` (store/chatHistory.ts). The browser-storage key `assistant-history`
// ({ v: 1, owner?, items }) holds it without syncing, and is where chats from before the sync wait to be uploaded. Both are cleaned on read.
// Nothing here touches storage or the store.

import { CHAT_FIT_BYTES } from '../shared/assistantChatRow.js';
import { cleanChange, type DraftChange } from './draftChange.js';
import type { CardDay } from './draftProgram.js';
import { readMealEvent, type MealDraftEvent } from '../shared/mealDraft.js';
import { readRecipeEvent, type RecipeDraftEvent } from '../shared/recipeDraft.js';
import { readWeekEvent, type WeekDraftEvent } from '../shared/weekDraft.js';
import { DRAFT_PHASES, noneLeft, type DraftEvent } from '../shared/programDraft.js';

export const HISTORY_KEY = 'assistant-history';
export const HISTORY_V = 1;
export const HISTORY_MAX_ITEMS = 30;
export const HISTORY_MAX_BYTES = 300_000;
/** The limit with syncing on: each chat is cut to CHAT_FIT_BYTES, and a smaller total would delete chats from every device before 30. */
export const SYNCED_MAX_BYTES = 1_500_000;
export const TITLE_MAX = 60;
export const SNIPPET_MAX = 90;
/** How long a deleted conversation can be brought back. */
export const UNDO_MS = 5000;

export interface StoredSaved { id: string; name: string; added: number }
export interface StoredDraft { event: DraftEvent; names: Record<string, string>; change?: DraftChange; gone?: boolean; saved?: StoredSaved; frozen?: CardDay[] }
/** A meal draft card kept with its turn (ADR 196): the event (ids and amounts) and whether it was discarded. */
export interface StoredMeal { event: MealDraftEvent; gone?: boolean }
/** A week draft card kept with its turn (ADR 203): the event, whether it was discarded and whether it was added. */
export interface StoredWeek { event: WeekDraftEvent; gone?: boolean; done?: boolean }
/** A recipe draft card kept with its turn (ADR 205): the event (name, servings, ingredient lines, steps; no number), whether it was discarded, saved to Recipes, and whether its numbers were already asked for (a restored card never asks again by itself). */
export interface StoredRecipeCard { event: RecipeDraftEvent; gone?: boolean; saved?: boolean; tried?: boolean; /** The usual amount the person typed on the card. */ usual?: number }
/** A turn's recipe card, and the second one when the answer drafted two (a dish and its sauce). */
export interface StoredRecipe extends StoredRecipeCard { also?: StoredRecipeCard }
export interface StoredTurn { role: 'user' | 'assistant'; content: string; read?: string[]; draft?: StoredDraft; meal?: StoredMeal; week?: StoredWeek; recipe?: StoredRecipe }
export interface Conversation { id: string; at: number; title: string; turns: StoredTurn[] }
export interface HistoryStore { items: Conversation[]; /** False when the stored value is from a version this code does not know: it is never written over. */ writable: boolean }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 100_000): string | null => (typeof v === 'string' && v.length <= max ? v : null);

/** Text with every lone surrogate and NUL replaced: the database refuses both. */
const wellFormed = (s: string): string => s.replace(/\u0000|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '\ufffd');

/** The title: the first question with its spaces folded, cut to 60 characters. */
export function titleOf(turns: readonly { role: string; content: string }[]): string {
  const q = (turns.find(t => t.role === 'user')?.content ?? '').replace(/\s+/g, ' ').trim();
  // Cut between characters, never through an emoji: half of one cannot be stored.
  return q.length > TITLE_MAX ? `${wellFormed(q.slice(0, TITLE_MAX - 1)).replace(/\ufffd$/, '').trimEnd()}…` : q || 'Conversation';
}

const keepRecipe = (r: StoredRecipeCard): StoredRecipeCard => ({ event: r.event, ...(r.gone ? { gone: true } : {}), ...(r.saved ? { saved: true } : {}), ...(r.tried ? { tried: true } : {}), ...(r.usual !== undefined ? { usual: r.usual } : {}) });
// A stored recipe card has been asked about its numbers already (`tried`): opening History never spends a fill by itself.
function cleanRecipeCard(v: unknown): StoredRecipeCard | null {
  if (!isObj(v)) return null;
  const event = readRecipeEvent(v.event);
  const usual = num(v.usual) && v.usual >= 0.5 && v.usual <= 99 ? v.usual : undefined;
  return event ? { event, ...(v.gone === true ? { gone: true as const } : {}), ...(v.saved === true ? { saved: true as const } : {}), tried: true, ...(usual !== undefined ? { usual } : {}) } : null;
}

/** What a record keeps of a turn: its role and text, the chips, and for a draft card its event, names and state (not the days left open). */
function keepTurn(t: { role: 'user' | 'assistant'; content: string; read?: string[]; draft?: StoredDraft & { open?: number[] }; meal?: StoredMeal; week?: StoredWeek; recipe?: StoredRecipe }): StoredTurn {
  const out: StoredTurn = { role: t.role, content: t.content };
  if (t.read && t.read.length) out.read = [...t.read];
  if (t.draft) {
    const { event, names, change, gone, saved, frozen } = t.draft;
    out.draft = { event, names, ...(change ? { change } : {}), ...(gone ? { gone: true } : {}), ...(saved ? { saved } : {}), ...(frozen ? { frozen } : {}) };
  }
  if (t.meal) out.meal = { event: t.meal.event, ...(t.meal.gone ? { gone: true } : {}) };
  if (t.week) out.week = { event: t.week.event, ...(t.week.gone ? { gone: true } : {}), ...(t.week.done ? { done: true } : {}) };
  if (t.recipe) out.recipe = { ...keepRecipe(t.recipe), ...(t.recipe.also ? { also: keepRecipe(t.recipe.also) } : {}) };
  return out;
}

/** The record for the live conversation, or null when there is nothing worth keeping (no question yet). */
export function toConversation(id: string, at: number, turns: readonly Parameters<typeof keepTurn>[0][]): Conversation | null {
  if (!turns.some(t => t.role === 'user')) return null;
  return { id, at, title: titleOf(turns), turns: turns.map(keepTurn) };
}

const cleanSaved = (v: unknown): StoredSaved | undefined => (isObj(v) && str(v.id) && str(v.name) && typeof v.added === 'number' ? { id: v.id as string, name: v.name as string, added: v.added } : undefined);
const cleanNames = (v: unknown): Record<string, string> | null => {
  if (!isObj(v)) return null;
  const out: Record<string, string> = {};
  for (const [k, n] of Object.entries(v)) { if (typeof n !== 'string') return null; out[k] = n; }
  return out;
};
const SOURCES = ['library', 'catalog', 'new'];
const numOrNull = (v: unknown): boolean => v === null || (typeof v === 'number' && Number.isFinite(v));
const isRow = (r: unknown): boolean => isObj(r) && ['id', 'name', 'rx', 'finalId', 'detail'].every(k => typeof r[k] === 'string') && SOURCES.includes(r.source as string) && numOrNull(r.lastLb) && numOrNull(r.suggestedLb);
/** The rows a saved card showed; anything that is not the exact shape is dropped (the card then draws from the library as it does for a live one). */
function cleanFrozen(v: unknown): CardDay[] | undefined {
  if (!Array.isArray(v)) return undefined;
  for (const d of v) if (!isObj(d) || typeof d.title !== 'string' || !Array.isArray(d.rows) || !d.rows.every(isRow)) return undefined;
  return v as CardDay[];
}
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const strs = (v: unknown): boolean => Array.isArray(v) && v.every(x => typeof x === 'string');
/** The fields of an item the card reads (`cardDays`, `rxText`): an exercise id, a number of sets, the phase, and reps or seconds (one of them). */
const goodItem = (it: unknown): boolean => isObj(it) && typeof it.ex === 'string' && num(it.sets) && DRAFT_PHASES.includes(it.phase as never)
  && ((num(it.reps) && it.seconds === undefined) || (num(it.seconds) && it.reps === undefined)) && (it.suggestedLb === undefined || num(it.suggestedLb));
const goodAdded = (a: unknown): boolean => isObj(a) && Object.values(a).every(x => isObj(x) && (x.source === 'catalog' || x.source === 'new') && typeof x.name === 'string' && typeof x.equipment === 'string' && strs(x.primary) && strs(x.secondary));
/** A draft the card can draw, checked field by field: anything else drops the card, and the turn's text stays. */
/** `left` as `totalLeft` reads it: a plain object holding a finite number for every counter. */
const goodLeft = (l: unknown): boolean => isObj(l) && Object.keys(noneLeft()).every(k => num(l[k]));
function cleanDraft(v: unknown): StoredDraft | null {
  if (!isObj(v) || !isObj(v.event)) return null;
  const e = v.event, d = e.draft;
  if (!isObj(d) || typeof d.title !== 'string' || !Array.isArray(d.days)) return null;
  for (const day of d.days) if (!isObj(day) || typeof day.title !== 'string' || !Array.isArray(day.items) || !day.items.every(goodItem)) return null;
  if (d.added !== undefined && !goodAdded(d.added)) return null;
  const names = cleanNames(v.names);
  if (!names || !goodLeft(e.left) || typeof e.note !== 'string') return null;
  if (e.request !== undefined && !isObj(e.request)) return null;
  const saved = cleanSaved(v.saved), frozen = cleanFrozen(v.frozen), change = cleanChange(v.change);
  return { event: e as unknown as DraftEvent, names, ...(change ? { change } : {}), ...(v.gone === true ? { gone: true } : {}), ...(saved ? { saved } : {}), ...(frozen ? { frozen } : {}) };
}
function cleanTurn(v: unknown): StoredTurn | null {
  if (!isObj(v) || (v.role !== 'user' && v.role !== 'assistant')) return null;
  const content = str(v.content);
  if (content === null) return null;
  const read = Array.isArray(v.read) && v.read.every(r => typeof r === 'string') && v.read.length ? (v.read as string[]) : undefined;
  const draft = v.role === 'assistant' && v.draft !== undefined ? cleanDraft(v.draft) : null;
  const mealEvent = v.role === 'assistant' && isObj(v.meal) ? readMealEvent(v.meal.event) : null;
  const meal = mealEvent && isObj(v.meal) ? { event: mealEvent, ...(v.meal.gone === true ? { gone: true as const } : {}) } : null;
  const weekEvent = v.role === 'assistant' && isObj(v.week) ? readWeekEvent(v.week.event) : null;
  const week = weekEvent && isObj(v.week) ? { event: weekEvent, ...(v.week.gone === true ? { gone: true as const } : {}), ...(v.week.done === true ? { done: true as const } : {}) } : null;
  const first = v.role === 'assistant' ? cleanRecipeCard(v.recipe) : null;
  const also = first && isObj(v.recipe) ? cleanRecipeCard(v.recipe.also) : null;
  const recipe = first ? { ...first, ...(also ? { also } : {}) } : null;
  return { role: v.role, content, ...(read ? { read } : {}), ...(draft ? { draft } : {}), ...(meal ? { meal } : {}), ...(week ? { week } : {}), ...(recipe ? { recipe } : {}) };
}
/** One record, or null when it is damaged (a bad id, no usable turn, or no question). */
export function cleanConversation(v: unknown): Conversation | null {
  if (!isObj(v) || !str(v.id, 100) || typeof v.at !== 'number' || !Number.isFinite(v.at) || !Array.isArray(v.turns)) return null;
  const turns = v.turns.map(cleanTurn);
  if (turns.length === 0 || turns.some(t => t === null)) return null;
  const ok = turns as StoredTurn[];
  if (!ok.some(t => t.role === 'user')) return null;
  return { id: v.id as string, at: v.at, title: titleOf(ok), turns: ok };
}

/** The stored value, cleaned. A record that is damaged is skipped and the rest load; another account's copy (`owner` differs) reads as empty; a version this code does not know reads as empty and is never written over. */
export function cleanStore(raw: unknown, owner: string | null): HistoryStore {
  if (raw === null || raw === undefined) return { items: [], writable: true };
  if (!isObj(raw)) return { items: [], writable: true }; // not our shape: nothing to keep, and the next save may replace it (LS keeps a damaged copy aside)
  if (raw.v !== HISTORY_V) return { items: [], writable: false };
  // A record saved before the sync adapter had named the account (no owner) is the same person's: it is claimed by the next save. One that names another account reads as empty.
  if (typeof raw.owner === 'string' && raw.owner !== owner) return { items: [], writable: true };
  const seen = new Set<string>();
  const items: Conversation[] = [];
  for (const it of Array.isArray(raw.items) ? raw.items : []) {
    const c = cleanConversation(it);
    if (c && !seen.has(c.id)) { seen.add(c.id); items.push(c); }
  }
  return { items: items.sort((a, b) => b.at - a.at), writable: true };
}

/** What goes into storage. */
export const toStored = (items: readonly Conversation[], owner: string | null): { v: number; owner?: string; items: Conversation[] } => ({ v: HISTORY_V, ...(owner ? { owner } : {}), items: [...items] });

const bytes = new TextEncoder();
/** Bytes, not characters: a non-ASCII chat takes more room in storage than its length says. */
const sizeOf = (items: readonly Conversation[]): number => bytes.encode(JSON.stringify(items)).length;
/** The newest 30 conversations that fit in about 300 KB; the oldest go first, and the newest one is always kept. */
export function capItems(items: readonly Conversation[], maxBytes = HISTORY_MAX_BYTES): Conversation[] {
  const out = [...items].sort((a, b) => b.at - a.at).slice(0, HISTORY_MAX_ITEMS);
  while (out.length > 1 && sizeOf(out) > maxBytes) out.pop();
  return out;
}
/** The list with this conversation added or replaced (same id), newest first, capped. */
export const upsert = (items: readonly Conversation[], c: Conversation, maxBytes?: number): Conversation[] => capItems([c, ...items.filter(x => x.id !== c.id)], maxBytes);
/** Chats this device held before the sync joined with the synced ones, by id (the newer `at` wins), capped. */
export function mergeById(synced: readonly Conversation[], device: readonly Conversation[]): Conversation[] {
  const byId = new Map(synced.map(c => [c.id, c]));
  for (const c of device.map(d => fitForSync(d))) { const have = byId.get(c.id); if (!have || c.at > have.at) byId.set(c.id, c); }
  return capItems([...byId.values()], SYNCED_MAX_BYTES);
}

const bytesOf = (c: Conversation): number => bytes.encode(JSON.stringify(c)).length;
/** A conversation small enough to send: the rows of saved cards go first, then the oldest cards, then the oldest exchanges, then the end of the longest text. */
export function fitForSync(c: Conversation, max = CHAT_FIT_BYTES): Conversation {
  // Every string, the cards' too.
  let turns = JSON.parse(JSON.stringify(c.turns), (_k, v: unknown) => (typeof v === 'string' ? wellFormed(v) : v)) as Conversation['turns'];
  const made = (): Conversation => ({ id: c.id, at: c.at, title: titleOf(turns), turns });
  const over = () => bytesOf(made()) > max;
  for (let i = 0; i < turns.length && over(); i++) {
    const t = turns[i]!;
    if (t.draft?.frozen) { const { frozen: _f, ...draft } = t.draft; turns[i] = { ...t, draft }; }
  }
  for (let i = 0; i < turns.length && over(); i++) {
    const { draft: _d, meal: _m, week: _w, recipe: _r, ...text } = turns[i]!;
    turns[i] = text as (typeof turns)[number];
  }
  while (over()) {
    const next = turns.findIndex((t, i) => i > 0 && t.role === 'user');
    if (next < 0) break;
    turns = turns.slice(next);
  }
  while (over()) {
    const i = turns.reduce((best, t, n) => (t.content.length > turns[best]!.content.length ? n : best), 0);
    const t = turns[i]!;
    if (t.content.length < 100) break;
    turns[i] = { ...t, content: `${wellFormed(t.content.slice(0, Math.floor(t.content.length / 2)))}…` };
  }
  return made();
}

export const removeItem = (items: readonly Conversation[], id: string): Conversation[] => items.filter(x => x.id !== id);

export type Group = 'Today' | 'Yesterday' | 'Earlier';
const dayStart = (t: number): number => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export function groupOf(at: number, now: number): Group {
  const today = dayStart(now);
  if (at >= today) return 'Today';
  const y = new Date(today); y.setDate(y.getDate() - 1);
  return at >= y.getTime() ? 'Yesterday' : 'Earlier';
}

/** Whether a conversation has any of the typed words (every word, in the title or any turn's text; case ignored). */
export function matches(c: Conversation, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = `${c.title}\n${c.turns.map(t => t.content).join('\n')}`.toLowerCase();
  return words.every(w => hay.includes(w));
}

export interface Section { group: Group; items: Conversation[] }
/** The list for the view: those that match, newest first, in Today, Yesterday and Earlier (an empty group is left out). */
export function sections(items: readonly Conversation[], now: number, query = ''): Section[] {
  const out: Section[] = [];
  for (const c of [...items].filter(x => matches(x, query)).sort((a, b) => b.at - a.at)) {
    const g = groupOf(c.at, now);
    const last = out[out.length - 1];
    if (last?.group === g) last.items.push(c); else out.push({ group: g, items: [c] });
  }
  return out;
}

/** A reply's words on one line: bold marks and list dashes dropped, cut to about 90 characters. */
export function snippetOf(c: Conversation): string {
  const last = [...c.turns].reverse().find(t => t.role === 'assistant');
  const s = (last?.content ?? '').replace(/\*\*/g, '').replace(/^\s*[-*]\s+/gm, '').replace(/\s+/g, ' ').trim();
  return s.length > SNIPPET_MAX ? `${s.slice(0, SNIPPET_MAX - 1).trimEnd()}…` : s;
}
/** True when a draft card is in the conversation (a discarded one does not count). */
export const hasDraft = (c: Conversation): boolean => c.turns.some(t => t.draft && !t.draft.gone);
/** How many cards the conversation made, a discarded one too: the limit counts every draft made, so a restored conversation counts again from its cards. */
export const draftsIn = (turns: readonly { draft?: unknown }[]): number => turns.filter(t => t.draft).length;

/** The time on a row: the clock time today, "Yesterday" is the group, so earlier days show the date. */
export function timeLabel(at: number, now: number, locale?: string): string {
  const d = new Date(at);
  if (groupOf(at, now) === 'Today') return d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  if (groupOf(at, now) === 'Yesterday') return d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}
/** The turns of a past conversation as the chat holds them: a copy, with nothing in flight. */
export const restoreTurns = (c: Conversation): StoredTurn[] => c.turns.map(keepTurn);

/** The words in the view. */
export const HISTORY_WORDS = {
  title: 'History',
  empty: 'Your conversations will show here',
  emptyHint: 'Each chat is saved to your account after every answer and shows on your devices.',
  noMatch: 'No conversation has those words.',
  foot: 'Saved to your account and shown on all your devices. Up to 30 conversations.',
  busy: 'An answer is on its way. Opening an older chat is off until it arrives.',
  blocked: 'Chats can’t be kept in this browser, so this one will not be in History.',
  deleteFailed: 'This browser would not save that change, so the chat was left as it was.',
  confirmClear: 'Clear all history? This removes every saved conversation from all your devices.',
} as const;
