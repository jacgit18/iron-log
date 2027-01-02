import { create } from 'zustand';
import { resolveLines } from '../lib/ingredientsClient.js';
import { priceFromResolve, type Price } from '../lib/recipeDraftState.js';
import { ask, getStatus, type ChatMessage, type DraftEvent, type Status } from '../lib/assistantClient.js';
import { askExtra, countsAsDraft, MESSAGES, readChips, revisingAfter, dropRevising } from '../lib/assistantView.js';
import { draftChange, type DraftChange } from '../lib/draftChange.js';
import { namesOf, type CardDay } from '../lib/draftProgram.js';
import { CONSENT_KEY, consentGiven, consentRecord } from '../lib/assistantConsent.js';
import { cleanConversation, draftsIn, fitForSync, restoreTurns, SYNCED_MAX_BYTES, toConversation, upsert, type Conversation, type StoredRecipeCard } from '../lib/assistantHistory.js';
import { LS } from '../lib/storage.js';
import type { MealDraftEvent } from '../shared/mealDraft.js';
import type { PriceDraftEvent } from '../shared/priceDraft.js';
import type { RecipeDraftEvent } from '../shared/recipeDraft.js';
import type { WeekDraftEvent } from '../shared/weekDraft.js';
import { DRAFT_LIMITS } from '../shared/programDraft.js';
import { adoptDeviceChats, clearHistory, ownerId, readHistory, writeHistory as storeHistory } from './chatHistory.js';
import { useAppStore } from './useAppStore.js';

// The assistant's conversation, kept in memory for as long as the app is open (brief ai-assistant-floating-button, PR 2, ADR 180): closing the sheet and opening it again resumes it,
// New conversation or a reload clears it. Each conversation is also saved to History after every answer (store/chatHistory.ts; synced, ADR 210). The request itself lives here, not in the sheet, so closing the sheet while an answer is
// on its way loses nothing; only New conversation cuts a request off.
export interface SavedDraft { id: string; name: string; added: number }
/** A recipe card as the chat holds it: what is kept, plus the numbers Fill nutrition found (memory only). */
export interface RecipeCard extends StoredRecipeCard { price?: Price }
/** Which of a turn's two recipe cards an action is for. */
export type RecipeAt = 0 | 1;
export const recipeAt = (r: (RecipeCard & { also?: RecipeCard }) | undefined, at: RecipeAt): RecipeCard | undefined => (at === 0 ? r : r?.also);
/** A price draft card (ADR 217). Held in memory only: it is not in History, so no item name or price is kept there as a card. `saved` once Save prices was tapped. */
export interface PriceCard { event: PriceDraftEvent; gone?: boolean; saved?: SavedPrices }
/** `notice`: the id of the store's Undo for this save (null when nothing was written). */
export interface SavedPrices { count: number; skipped: string[]; notice: number | null; undone?: boolean }
export interface Turn extends ChatMessage { read?: string[]; prices?: PriceCard; /** A meal draft card (ADR 196): saved-food ids and amounts; nothing in it is a number about a food. */ meal?: { event: MealDraftEvent; gone?: boolean }; /** A week draft card (ADR 203): ids, days, meals and portions; `done` once Add to plan was tapped (the card is not offered again, also after a reload). */ week?: { event: WeekDraftEvent; gone?: boolean; done?: boolean }; /** A recipe draft card (ADR 205): the event has no number; `price` is what Fill nutrition found (kept in memory only), `tried` that the numbers were asked for once (kept, so a reopened conversation never asks again by itself), `saved` that Save to Recipes was tapped. */ recipe?: RecipeCard & { also?: RecipeCard }; draft?: { event: DraftEvent; names: Record<string, string>; /** What this revision changed against the draft it replaced (a fresh draft has none). */ change?: DraftChange; gone?: boolean; saved?: SavedDraft; /** What the card showed when it was saved (its rows would resolve to library exercises afterwards). */ frozen?: CardDay[]; /** The days left open (the first when unset). */ open?: number[] } }

export interface ChatState {
  /** The screen the sheet was opened from (a tab name); display only, never sent. */
  from: string | null;
  status: Status | null;
  /** This account has agreed on this device that questions and health data go to Anthropic; nothing is sent without it. */
  consent: boolean;
  turns: Turn[];
  /** What is typed in the question box (kept so a closed sheet resumes with it). */
  text: string;
  /** The question being answered; it joins the conversation only when the answer arrives. */
  pending: string | null;
  tools: string[];
  problem: string;
  capSec: number | null;
  draftsMade: number;
  /** The id the live conversation is kept under in History (made with its first answer). */
  convId: string | null;
  /** True once a save was refused (storage full or blocked): History says so. */
  keepFailed: boolean;
  /** The turn whose card the next typed message changes; set only by that card's Change button. */
  revising: number | null;
  /** Set when the button opens the sheet, cleared when focus is back on the button: the button is not drawn while any sheet is open, so it takes focus back the moment it is drawn again. */
  returnFocus: boolean;
  setFrom(tab: string | null): void;
  setReturnFocus(on: boolean): void;
  loadStatus(): Promise<void>;
  /** Ticking or unticking the box that lets a question be sent (lib/assistantConsent.ts). */
  agree(on: boolean): void;
  setText(text: string): void;
  setRevising(turn: number | null): void;
  /** `opts.base`: the request form's Start from choice, sent so the server starts the draft from that program. */
  send(text: string, opts?: { base?: 'A' | 'B' }): Promise<void>;
  restart(): void;
  /** Replaces the live conversation with a past one; false (and nothing changes) while an answer is on its way. */
  openConversation(c: Conversation): boolean;
  saveDraft(turn: number, saved: SavedDraft, frozen: CardDay[]): void;
  /** Which days of a draft card are open, kept so reopening the sheet shows the card as it was left. */
  setDraftOpen(turn: number, days: number[]): void;
  discardDraft(turn: number): void;
  discardMeal(turn: number): void;
  discardWeek(turn: number): void;
  weekAdded(turn: number): void;
  discardPrices(turn: number): void;
  pricesSaved(turn: number, saved: SavedPrices): void;
  discardRecipe(turn: number, at?: RecipeAt): void;
  recipeSaved(turn: number, at?: RecipeAt): void;
  /** The usual amount typed on a recipe card. */
  setRecipeUsual(turn: number, at: RecipeAt, usual: number): void;
  /** Works the recipe card's numbers out through Fill nutrition (one fill): automatically once when the draft arrives, and again only when the person taps the button. Never throws. */
  priceRecipe(turn: number, at?: RecipeAt): Promise<void>;
}

/** What stops a question from being sent right now: one is already being answered, the assistant is off, the day's allowance is used, the conversation is full, or there is no connection. */
export function chatBlocked(s: Pick<ChatState, 'status' | 'turns' | 'pending' | 'capSec'>, online: boolean): boolean {
  const ok = s.status?.ok === true ? s.status : null;
  const capped = s.capSec !== null || ok?.capped === true;
  const full = s.turns.length + 1 >= (ok ? ok.maxMessages : 20); // the next question and its answer would pass the limit
  return s.pending !== null || !ok?.on || capped || full || !online;
}

export { clearHistory, readHistory };
/** Writes the list; false when it could not be kept (or the stored value is from a version this code does not know). */
export function writeHistory(items: readonly Conversation[]): boolean {
  if (!readHistory().writable) return false;
  const ok = storeHistory(items);
  useAssistantChat.setState({ keepFailed: !ok });
  return ok;
}
const storedConsent = (): boolean => consentGiven(LS.get(CONSENT_KEY), ownerId());
const newId = (): string => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);
/** The `at` of the saved copy the open chat matches, so one written by another device is not written over. Compared for equality only: device clocks differ. */
let keptAt = 0;
/** Keeps the live conversation (after an answer, and when a card is saved or discarded). */
function keepLive(): void {
  const { turns, convId } = useAssistantChat.getState();
  const synced = useAppStore.getState().storeMode === 'db';
  const history = readHistory();
  let id = convId ?? newId();
  if (synced && convId !== null && history.writable) {
    const saved = history.items.find(x => x.id === convId);
    if (!saved && keptAt) return; // deleted or erased elsewhere: saving would bring its words back
    if (saved && saved.at !== keptAt) id = newId(); // continued on another device meanwhile: keep both
  }
  const c = toConversation(id, Date.now(), turns);
  if (!c) return;
  if (id !== convId) useAssistantChat.setState({ convId: id });
  keptAt = c.at; // before the write, which the follower below sees at once
  writeHistory(upsert(history.items, synced ? fitForSync(c) : c, synced ? SYNCED_MAX_BYTES : undefined));
}

/** The open chat follows its saved copy: deleted or erased (here or on another device), it is cleared; continued elsewhere, it shows that. */
function followSaved(before: { id: string }[], after: { id: string; data: unknown }[]): void {
  const { convId, pending, restart } = useAssistantChat.getState();
  if (convId === null) return;
  const now = after.find(x => x.id === convId);
  if (!now) { if (before.some(x => x.id === convId)) restart(); return; }
  const c = pending === null ? cleanConversation(now.data) : null; // while an answer is on its way, keepLive keeps both
  if (!c || c.at === keptAt) return;
  keptAt = c.at;
  const turns = restoreTurns(c) as Turn[];
  useAssistantChat.setState({ turns, draftsMade: draftsIn(turns), revising: null });
}

/** The turns with one recipe card of one turn changed. */
const patchRecipe = (turns: Turn[], turn: number, at: RecipeAt, patch: Partial<RecipeCard>): Turn[] => turns.map((t, i) => {
  if (i !== turn || !t.recipe) return t;
  if (at === 0) return { ...t, recipe: { ...t.recipe, ...patch } };
  return t.recipe.also ? { ...t, recipe: { ...t.recipe, also: { ...t.recipe.also, ...patch } } } : t;
});

let abort: AbortController | null = null;
let seen: string[] = []; // catalog exercise ids the search tool found in this conversation; sent back so a later draft may use them (the server re-reads each)

const initial = () => ({ status: null as Status | null, consent: false, turns: [] as Turn[], text: '', pending: null as string | null, tools: [] as string[], problem: '', capSec: null as number | null, draftsMade: 0, revising: null as number | null, convId: null as string | null, keepFailed: false });

export const useAssistantChat = create<ChatState>((set, get) => ({
  from: null,
  returnFocus: false,
  ...initial(),
  setReturnFocus: returnFocus => set({ returnFocus }),
  setFrom: from => set({ from }),
  // Asked each time the sheet opens. A good answer that says the allowance is back clears the used-up state kept from earlier; a failed call (offline) never replaces a good status, so a working chat stays usable.
  agree: on => {
    if (on) LS.set(CONSENT_KEY, consentRecord(ownerId())); else LS.remove(CONSENT_KEY);
    set({ consent: on });
  },
  loadStatus: async () => {
    set({ consent: storedConsent() });
    const s = await getStatus();
    if (s.ok) set(cur => ({ status: s, ...(!s.capped && cur.capSec !== null ? { capSec: null } : {}) }));
    else if (get().status?.ok !== true) set({ status: s });
  },
  setText: text => set({ text }),
  setRevising: revising => set({ revising }),
  /** The card goes back with `revise: true` only when the person tapped Change this draft on it and then sends. The request form, the suggestion buttons and a plain typed question never send a card, so they always make a fresh draft or a plain question. */
  send: async (text, opts) => {
    const q = text.trim();
    const s0 = get();
    if (!q || !(s0.consent || storedConsent()) || chatBlocked(s0, typeof navigator === 'undefined' || navigator.onLine !== false)) return;
    set({ problem: '', tools: [], pending: q, text: '' });
    const ctrl = new AbortController(); abort = ctrl;
    // The card being changed goes back with its request so the assistant can change it ("make Day 3 shorter"); the server checks it again.
    const target = s0.revising !== null ? s0.turns[s0.revising]?.draft : undefined;
    const shownEvent = target && !target.gone && !target.saved ? target.event : undefined;
    const r = await ask([...s0.turns.map(({ role, content }) => ({ role, content })), { role: 'user', content: q }], name => { if (!ctrl.signal.aborted) set(s => ({ tools: [...s.tools, name] })); }, ctrl.signal, { ...askExtra(shownEvent, s0.draftsMade, seen), ...(opts?.base ? { base: opts.base } : {}), onFound: ids => { if (ctrl.signal.aborted) return; seen = [...new Set([...seen, ...ids])].slice(-DRAFT_LIMITS.catalogIds); } });
    const aborted = ctrl.signal.aborted;
    if (aborted) return; // New conversation cut this request off: nothing it returns counts, and it must not clear a Change tapped since
    set(s => ({ revising: revisingAfter(s.revising, { ok: r.ok, aborted }), ...(countsAsDraft({ ok: r.ok, hasDraft: r.ok && !!r.draft, aborted }) ? { draftsMade: s.draftsMade + 1 } : {}), pending: null }));
    if (r.ok) {
      const draft = r.draft ? { event: r.draft, names: namesOf(r.draft.draft, useAppStore.getState().cfg), ...(shownEvent ? { change: draftChange(shownEvent.draft, r.draft.draft) } : {}) } : undefined;
      set(s => ({ turns: [...s.turns, { role: 'user', content: q }, { role: 'assistant', content: r.text, read: readChips(r.tools), ...(draft ? { draft } : {}), ...(r.meal ? { meal: { event: r.meal } } : {}), ...(r.week ? { week: { event: r.week } } : {}), ...(r.recipe ? { recipe: { event: r.recipe, ...(r.recipeAlso ? { also: { event: r.recipeAlso } } : {}) } } : {}), ...(r.prices ? { prices: { event: r.prices } } : {}) }] }));
      keepLive();
      const last = get().turns.length - 1; // each card prices itself once, automatically (owner pick, brief recipe-draft): one fill each
      if (r.recipe) void get().priceRecipe(last);
      if (r.recipeAlso) void get().priceRecipe(last, 1);
      return;
    }
    set({ text: q }); // the question stays in the box to send again (usually not counted: see `counted`)
    if (r.reason === 'cap') { set({ capSec: r.retryAfterSec ?? 0 }); return; }
    set({ problem: r.counted ? MESSAGES.unavailableCounted : r.reason === 'offline' ? MESSAGES.offline : r.reason === 'long' ? MESSAGES.long : r.reason === 'off' ? MESSAGES.off : MESSAGES.unavailable });
  },
  restart: () => { abort?.abort(); abort = null; seen = []; keptAt = 0; set({ ...initial(), status: get().status, consent: get().consent, text: get().text }); },
  openConversation: c => {
    if (get().pending !== null) return false;
    abort?.abort(); abort = null; seen = []; keptAt = c.at;
    const turns = restoreTurns(c) as Turn[];
    set({ ...initial(), status: get().status, consent: get().consent, text: get().text, turns, draftsMade: draftsIn(turns), convId: c.id });
    return true;
  },
  /** A saved card cannot be changed, so its Change tap ends; it keeps what it showed and its Saved line, so reopening the sheet does not offer Save a second time. */
  saveDraft: (turn, saved, frozen) => { set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.draft ? { ...t, draft: { ...t.draft, saved, frozen } } : t)), revising: dropRevising(s.revising, turn) })); keepLive(); },
  setDraftOpen: (turn, open) => set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.draft ? { ...t, draft: { ...t.draft, open } } : t)) })),
  discardPrices: turn => set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.prices ? { ...t, prices: { ...t.prices, gone: true } } : t)) })),
  pricesSaved: (turn, saved) => set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.prices ? { ...t, prices: { ...t.prices, saved } } : t)) })),
  discardWeek: turn => { set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.week ? { ...t, week: { ...t.week, gone: true } } : t)) })); keepLive(); },
  weekAdded: turn => { set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.week ? { ...t, week: { ...t.week, done: true } } : t)) })); keepLive(); },
  discardRecipe: (turn, at = 0) => { set(s => ({ turns: patchRecipe(s.turns, turn, at, { gone: true }) })); keepLive(); },
  recipeSaved: (turn, at = 0) => { set(s => ({ turns: patchRecipe(s.turns, turn, at, { saved: true }) })); keepLive(); },
  setRecipeUsual: (turn, at, usual) => { set(s => ({ turns: patchRecipe(s.turns, turn, at, { usual }) })); keepLive(); },
  priceRecipe: async (turn, at = 0) => {
    const held = recipeAt(get().turns[turn]?.recipe, at);
    if (!held || held.gone || held.price?.s === 'pricing' || held.price?.s === 'done' || held.price?.s === 'none') return; // one fill per draft: never again after an answer, even one that counted nothing
    const event = held.event;
    const put = (patch: { tried?: true; price: Price }) => set(s => (recipeAt(s.turns[turn]?.recipe, at)?.event === event ? { turns: patchRecipe(s.turns, turn, at, patch) } : {})); // only the card this call began with: a new conversation replaced the turns
    put({ tried: true, price: { s: 'pricing' } });
    keepLive();
    put({ price: priceFromResolve(await resolveLines(event.lines, AbortSignal.timeout(60_000)), event) }); // a request that never answers settles as unavailable, so the card's Save is never held for good
  },
  discardMeal: turn => { set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.meal ? { ...t, meal: { ...t.meal, gone: true } } : t)) })); keepLive(); },
  discardDraft: turn => { set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.draft ? { ...t, draft: { ...t.draft, gone: true } } : t)), revising: dropRevising(s.revising, turn) })); keepLive(); },
}));

useAppStore.subscribe?.((s, prev) => {
  if (s.chats !== prev.chats) followSaved(prev.chats, s.chats);
  // Chats this device kept before History synced are uploaded once the first pull has landed (ADR 210). After the pull's own
  // task: it reports itself finished before it hands over the chats it brought, which the 30 and size limits must count.
  if (s.sync !== prev.sync || s.storeMode !== prev.storeMode) queueMicrotask(adoptDeviceChats);
});
