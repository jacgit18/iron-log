import { signIn } from '../sync/devUser.js';
import { readMealEvent, type MealDraftEvent } from '../shared/mealDraft.js';
import { readPriceEvent, type PriceDraftEvent } from '../shared/priceDraft.js';
import { readRecipeEvent, type RecipeDraftEvent } from '../shared/recipeDraft.js';
import { readWeekEvent, type WeekDraftEvent } from '../shared/weekDraft.js';
import type { DraftEvent, DraftLeft, DraftRequest, ProgramDraft } from '../shared/programDraft.js';

// The page's calls to /api/assistant (brief ai-assistant, ADR 162). The answer is a stream of JSON lines: a line for each tool being read, then the answer.
// Nothing is stored here or on the server: the conversation is the page's own state. Every failure comes back as a plain reason, never a throw.
export interface ChatMessage { role: 'user' | 'assistant'; content: string }
export type Status = { ok: true; on: boolean; why?: 'off' | 'no-key'; capped: boolean; retryAfterSec: number | null; maxQuestion: number; maxMessages: number } | { ok: false; reason: 'offline' | 'unavailable' };
export type { DraftEvent };
export type Reply =
  | { ok: true; text: string; tools: string[]; draft?: DraftEvent; /** A meal draft (ADR 196): saved-food ids and amounts only. */ meal?: MealDraftEvent; /** A week draft (ADR 203): saved-food ids, days, meals and portions only. */ week?: WeekDraftEvent; /** A recipe draft (ADR 205): name, servings, ingredient lines and steps; no number about the food. */ recipe?: RecipeDraftEvent; /** The second recipe of the same answer (a dish and its sauce). */ recipeAlso?: RecipeDraftEvent; /** A price draft (ADR 217): estimated prices for bought items with none. */ prices?: PriceDraftEvent }
  | { ok: false; reason: 'offline' | 'unavailable' | 'off' | 'cap' | 'long'; retryAfterSec: number | null; counted?: boolean };

const headers = () => ({ 'content-type': 'application/json', 'x-client-version': __APP_VERSION__, ...signIn() });
/** The browser's own date (YYYY-MM-DD): the server's clock is UTC, so weeks and "last N days" would shift for an evening in the Americas. */
const localToday = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export async function getStatus(): Promise<Status> {
  let res: Response;
  try { res = await fetch('/api/assistant/status', { headers: headers() }); } catch { return { ok: false, reason: 'offline' }; }
  const b = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !b || b.ok !== true) return { ok: false, reason: 'unavailable' };
  return { ok: true, on: b.on === true, ...(b.why === 'off' || b.why === 'no-key' ? { why: b.why } : {}), capped: b.capped === true, retryAfterSec: num(b.retryAfterSec), maxQuestion: num(b.maxQuestion) ?? 1000, maxMessages: num(b.maxMessages) ?? 20 };
}

/** Sends the conversation and waits for the answer; `onTool` hears each tool as the server reads it. */
/** `extra.draft` is the draft on screen (sent back for a revision; the server re-checks it) and `extra.draftsMade` how many drafts this conversation has (3 at most). */
export async function ask(messages: ChatMessage[], onTool: (name: string) => void, signal?: AbortSignal, extra: { draft?: ProgramDraft; draftRequest?: DraftRequest; revise?: boolean; draftsMade?: number; /** Catalog ids the search tool found earlier in this conversation (the server re-reads each). */ catalogIds?: string[]; /** Called with the catalog ids a search finds, to send back with later questions. */ onFound?: (ids: string[]) => void; /** Program A or B chosen in the request form: the server starts the draft from it. */ base?: 'A' | 'B' } = {}): Promise<Reply> {
  let res: Response;
  try { res = await fetch('/api/assistant/chat', { method: 'POST', headers: headers(), body: JSON.stringify({ messages, today: localToday(), ...(extra.draft ? { draft: extra.draft, ...(extra.revise ? { revise: true } : {}), ...(extra.draftRequest ? { draftRequest: extra.draftRequest } : {}) } : {}), ...(extra.draftsMade ? { draftsMade: extra.draftsMade } : {}), ...(extra.catalogIds?.length ? { catalogIds: extra.catalogIds } : {}), ...(extra.base ? { base: extra.base } : {}) }), ...(signal ? { signal } : {}) }); } catch { return { ok: false, reason: 'offline', retryAfterSec: null }; }
  if (!res.ok || !res.body) {
    const b = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const why = b?.why;
    return { ok: false, reason: why === 'cap' ? 'cap' : why === 'long' ? 'long' : why === 'off' || why === 'no-key' ? 'off' : 'unavailable', retryAfterSec: num(b?.retryAfterSec) };
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  let reply: Reply | null = null;
  let draft: DraftEvent | undefined;
  let meal: MealDraftEvent | undefined;
  let week: WeekDraftEvent | undefined;
  let recipe: RecipeDraftEvent | undefined;
  let recipeAlso: RecipeDraftEvent | undefined;
  let prices: PriceDraftEvent | undefined;
  // A draft or a meal draft that arrived is kept even when the stream then ends without its closing sentence.
  const withDraft = (r: Reply | null): Reply | null => {
    const extra = { ...(draft ? { draft } : {}), ...(meal ? { meal } : {}), ...(week ? { week } : {}), ...(recipe ? { recipe } : {}), ...(recipeAlso ? { recipeAlso } : {}), ...(prices ? { prices } : {}) };
    if (r?.ok) return draft || meal || week || recipe || prices ? { ...r, ...extra } : r;
    if (!r && prices && !draft && !meal && !week && !recipe) return { ok: true, text: 'Here is the price draft.', tools: ['propose_prices'], prices };
    if (!r && (draft || meal || week || recipe)) return { ok: true, text: draft ? 'Here is the draft.' : recipe && !meal && !week ? 'Here is the recipe draft.' : week && !meal ? 'Here is the week draft.' : 'Here is the meal draft.', tools: [draft ? 'draft_program' : recipe && !meal && !week ? 'propose_recipe' : week && !meal ? 'propose_week' : 'propose_meal'], ...extra };
    return r;
  };
  const take = (line: string) => {
    let e: Record<string, unknown>;
    try { e = JSON.parse(line) as Record<string, unknown>; } catch { return; }
    if (e.t === 'tool' && typeof e.name === 'string') onTool(e.name);
    else if (e.t === 'found' && Array.isArray(e.ids)) extra.onFound?.(e.ids.filter((x): x is string => typeof x === 'string'));
    else if (e.t === 'draft' && e.draft && typeof e.draft === 'object') draft = { draft: e.draft as ProgramDraft, left: (e.left ?? {}) as DraftLeft, note: typeof e.note === 'string' ? e.note : '', ...(e.request && typeof e.request === 'object' ? { request: e.request as DraftRequest } : {}) };
    else if (e.t === 'meal') { const m = readMealEvent(e.meal); if (m) meal = m; }
    else if (e.t === 'prices') { const p = readPriceEvent(e.prices); if (p) prices = p; }
    else if (e.t === 'week') { const w = readWeekEvent(e.week); if (w) week = w; }
    else if (e.t === 'recipe') { const r = readRecipeEvent(e.recipe); if (r && !recipe) recipe = r; else if (r) recipeAlso ??= r; }
    else if (e.t === 'answer' && typeof e.text === 'string') reply = { ok: true, text: e.text, tools: Array.isArray(e.tools) ? e.tools.filter((x): x is string => typeof x === 'string') : [] };
    else if (e.t === 'error') reply = { ok: false, reason: e.why === 'cap' ? 'cap' : 'unavailable', retryAfterSec: num(e.retryAfterSec), ...(e.counted === true ? { counted: true } : {}) };
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      const lines = pending.split('\n');
      pending = lines.pop() ?? '';
      lines.filter(Boolean).forEach(take);
    }
    if (pending.trim()) take(pending);
  } catch { return withDraft(reply) ?? { ok: false, reason: signal?.aborted ? 'unavailable' : 'offline', retryAfterSec: null }; }
  return withDraft(reply) ?? { ok: false, reason: 'unavailable', retryAfterSec: null };
}
