import { beforeEach, describe, expect, it, vi } from 'vitest';

let statusNow: unknown;
const ok = { ok: true as const, on: true, capped: false, retryAfterSec: null, maxQuestion: 1000, maxMessages: 20 };
const calls: { messages: { role: string; content: string }[]; extra: Record<string, unknown> }[] = [];
let reply: unknown = { ok: true, text: 'Fine.', tools: ['get_program'] };
let gate: Promise<void> | null = null;
vi.mock('../lib/assistantClient.js', () => ({
  getStatus: async () => statusNow ?? ok,
  ask: async (messages: { role: string; content: string }[], _t: unknown, signal: AbortSignal, extra: Record<string, unknown>) => { calls.push({ messages, extra }); if (gate) await gate; if (signal.aborted) return { ok: false, reason: 'unavailable', retryAfterSec: null }; return reply; },
}));
let resolveNow: unknown = { ok: false, reason: 'offline' };
const resolved: string[][] = [];
let resolveGate: Promise<void> | null = null;
vi.mock('../lib/ingredientsClient.js', () => ({ resolveLines: async (lines: string[]) => { resolved.push(lines); if (resolveGate) await resolveGate; return resolveNow; } }));
vi.mock('./useAppStore.js', () => ({ useAppStore: { getState: () => ({ cfg: { ex: {} } }) } }));

const { useAssistantChat, chatBlocked } = await import('./assistantChat.js');
const st = () => useAssistantChat.getState();
const draftReply = { ok: true, text: 'Here.', tools: ['draft_program'], draft: { draft: { title: 'P', days: [] }, left: {}, note: '' } };

beforeEach(async () => { statusNow = undefined; calls.length = 0; reply = { ok: true, text: 'Fine.', tools: ['get_program'] }; gate = null; st().restart(); useAssistantChat.setState({ from: null, text: '' }); await st().loadStatus(); st().agree(true); });

describe('the agreement to send health data', () => {
  it('stays ticked through New conversation', () => {
    st().restart();
    expect(st().consent).toBe(true);
  });

  it('sends nothing until the box is ticked, and again nothing once it is unticked', async () => {
    st().agree(false);
    await st().send('How am I doing?');
    expect(calls).toHaveLength(0);
    st().agree(true);
    await st().send('How am I doing?');
    expect(calls).toHaveLength(1);
    st().agree(false);
    await st().send('And now?');
    expect(calls).toHaveLength(1);
  });
});

describe('the in-memory conversation', () => {
  it('keeps the turns while nothing clears them (the sheet closing does not touch the store)', async () => {
    await st().send('How am I doing?');
    expect(st().turns.map(t => t.role)).toEqual(['user', 'assistant']);
    expect(st().turns[1]!.read).toEqual(['your program']);
    expect(st().pending).toBeNull();
    expect(st().text).toBe('');
  });
  it('sends the whole conversation each time, and nothing about the screen it was opened from', async () => {
    st().setFrom('progress');
    await st().send('one');
    await st().send('two');
    expect(calls[1]!.messages.map(m => m.content)).toEqual(['one', 'Fine.', 'two']);
    expect(JSON.stringify(calls)).not.toContain('progress');
  });
  it('New conversation clears turns, drafts made, revising and problems', async () => {
    reply = draftReply;
    await st().send('draft');
    expect(st().draftsMade).toBe(1);
    st().setRevising(1);
    st().restart();
    expect(st().turns).toEqual([]);
    expect(st().draftsMade).toBe(0);
    expect(st().revising).toBeNull();
    expect(st().status?.ok).toBe(true); // the status is not asked again
  });
  it('a failed send keeps the question in the box and says why', async () => {
    reply = { ok: false, reason: 'unavailable', retryAfterSec: null };
    await st().send('hello');
    expect(st().text).toBe('hello');
    expect(st().turns).toEqual([]);
    expect(st().problem).toMatch(/not available/);
  });
  it('the allowance used up blocks sending and is remembered', async () => {
    reply = { ok: false, reason: 'cap', retryAfterSec: 60 };
    await st().send('x');
    expect(st().capSec).toBe(60);
    expect(chatBlocked(st(), true)).toBe(true);
  });
  it('a request cut off by New conversation counts for nothing', async () => {
    let open!: () => void; gate = new Promise(r => { open = r; });
    reply = draftReply;
    const p = st().send('draft');
    expect(st().pending).toBe('draft');
    st().restart();
    open(); await p;
    expect(st().turns).toEqual([]);
    expect(st().draftsMade).toBe(0);
    expect(st().pending).toBeNull();
  });
  it('an answer that arrives while the sheet is closed still joins the conversation', async () => {
    let open!: () => void; gate = new Promise(r => { open = r; });
    const p = st().send('slow');
    open(); await p;
    expect(st().turns).toHaveLength(2);
  });
});

describe('the status asked each time the sheet opens', () => {
  it('clears a used-up allowance once the server says it is back', async () => {
    reply = { ok: false, reason: 'cap', retryAfterSec: 60 };
    await st().send('x');
    expect(chatBlocked(st(), true)).toBe(true);
    await st().loadStatus(); // the server still says capped: false in this stub, so the allowance is back
    expect(st().capSec).toBeNull();
    expect(chatBlocked(st(), true)).toBe(false);
  });
  it('keeps the allowance used up while the server says capped', async () => {
    statusNow = { ...ok, capped: true, retryAfterSec: 300 };
    await st().loadStatus();
    expect(chatBlocked(st(), true)).toBe(true);
  });
  it('a failed status call does not replace a good status', async () => {
    statusNow = { ok: false, reason: 'offline' };
    await st().loadStatus();
    expect(st().status?.ok).toBe(true);
  });
});

describe('a draft card', () => {
  it('keeps which days were open', async () => {
    reply = draftReply;
    await st().send('draft');
    st().setDraftOpen(1, [0, 2]);
    expect(st().turns[1]!.draft!.open).toEqual([0, 2]);
  });
  it('stays saved after the sheet is closed and opened again, and a saved card is never sent back for a change', async () => {
    reply = draftReply;
    await st().send('draft');
    st().setRevising(1);
    st().saveDraft(1, { id: 'L:1', name: 'P', added: 2 }, []);
    expect(st().turns[1]!.draft!.saved).toEqual({ id: 'L:1', name: 'P', added: 2 });
    expect(st().revising).toBeNull();
    reply = { ok: true, text: 'ok', tools: [] };
    st().setRevising(1);
    await st().send('more');
    expect(calls.at(-1)!.extra.revise).toBeUndefined();
  });
  it('Discard hides the card and ends its Change tap', async () => {
    reply = draftReply;
    await st().send('draft');
    st().setRevising(1);
    st().discardDraft(1);
    expect(st().turns[1]!.draft!.gone).toBe(true);
    expect(st().revising).toBeNull();
  });
  it('the conversation limit blocks the next question', () => {
    expect(chatBlocked({ status: ok, turns: new Array(19).fill({ role: 'user', content: '' }), pending: null, capSec: null }, true)).toBe(true);
    expect(chatBlocked({ status: ok, turns: [], pending: null, capSec: null }, false)).toBe(true);
    expect(chatBlocked({ status: ok, turns: [], pending: null, capSec: null }, true)).toBe(false);
  });
});

describe('the change line on a revised card', () => {
  const card = (...days: string[][]) => ({ ok: true, text: 'Here.', tools: ['draft_program'], draft: { draft: { title: 'P', days: days.map((d, i) => ({ title: `D${i + 1}`, items: d.map(ex => ({ ex, sets: 3, reps: 8, phase: 'hyp' })) })) }, left: {}, note: '' } });
  it('compares a revision with the card that was tapped, so a second revision compares with the first revision', async () => {
    reply = card(['a', 'b', 'c']); await st().send('draft');
    expect(st().turns[1]!.draft!.change).toBeUndefined(); // a fresh draft has none
    reply = card(['a', 'b']); st().setRevising(1); await st().send('drop c');
    expect(st().turns[3]!.draft!.change).toMatchObject({ added: 0, removed: 1, kept: 2 });
    reply = card(['a', 'x']); st().setRevising(3); await st().send('swap b for x');
    expect(st().turns[5]!.draft!.change).toMatchObject({ added: 1, removed: 1, kept: 1 }); // against the second card, not the first
  });
  it('survives the History record: the turn kept from the store restores with its change', async () => {
    reply = card(['a', 'b']); await st().send('draft');
    reply = card(['a']); st().setRevising(1); await st().send('drop b');
    const { toConversation, restoreTurns } = await import('../lib/assistantHistory.js');
    const c = toConversation('id', 1, st().turns)!;
    expect(restoreTurns(JSON.parse(JSON.stringify(c)))[3]!.draft!.change).toMatchObject({ removed: 1, kept: 1 });
  });
});

describe('a meal draft turn (ADR 196)', () => {
  const meal = { lines: [{ id: 'milk', amount: 1 }], notSaved: ['kimchi'] };
  it('puts the card on the answer turn, does not count it as a program draft, and Discard hides it', async () => {
    reply = { ok: true, text: '1 food.', tools: ['propose_meal'], meal };
    await st().send('milk');
    expect(st().turns[1]!.meal).toEqual({ event: meal });
    expect(st().draftsMade).toBe(0); // the three-program-drafts limit is not used by a meal
    st().discardMeal(1);
    expect(st().turns[1]!.meal).toEqual({ event: meal, gone: true });
    expect(st().turns[1]!.content).toBe('1 food.');
  });
});

describe('a recipe draft turn (brief recipe-draft, ADR 205)', () => {
  const event = { name: 'Bowl', servings: 2, lines: ['2 chicken breasts, 400 g', '1 cup rice'], steps: ['Cook.'], extra: 0 };
  const recipeReply = { ok: true, text: 'A bowl.', tools: ['propose_recipe'], recipe: event };
  const matched = (line: string) => ({ line, status: 'matched', food: 'USDA row', confidence: 'high', grams: 200, gramsFrom: 'text', per100: { kcal: 150, p: 20, c: 5, f: 3 } });
  beforeEach(() => { resolved.length = 0; resolveGate = null; resolveNow = { ok: false, reason: 'offline' }; });

  it('prices itself once when it arrives: one fill with exactly the draft lines, numbers per serving kept on the turn', async () => {
    resolveNow = { ok: true, lines: event.lines.map(matched), left: 4, max: 5 };
    reply = recipeReply;
    await st().send('a chicken bowl');
    await vi.waitFor(() => expect(st().turns[1]!.recipe!.price?.s).toBe('done'));
    expect(resolved).toEqual([event.lines]);
    const price = st().turns[1]!.recipe!.price!;
    expect(price.s === 'done' && price.filled.kcal).toBe(300); // 2 x 150 x 2 over 2 servings
    expect(st().turns[1]!.recipe!.tried).toBe(true);
  });
  it('two cards of one answer are each priced, saved and discarded on their own (brief assistant-recipe-gaps)', async () => {
    resolveNow = { ok: true, lines: event.lines.map(matched), left: 3, max: 5 };
    reply = { ...recipeReply, recipeAlso: { ...event, name: 'Glaze' } };
    await st().send('wings and a glaze');
    await vi.waitFor(() => expect(st().turns[1]!.recipe!.also!.price?.s).toBe('done'));
    expect(resolved).toHaveLength(2);
    st().setRecipeUsual(1, 1, 3);
    st().recipeSaved(1, 1);
    st().discardRecipe(1);
    expect(st().turns[1]!.recipe).toMatchObject({ gone: true, also: { usual: 3, saved: true, event: { name: 'Glaze' } } });
    expect(st().turns[1]!.recipe!.also!.gone).toBeUndefined();
  });
  it('shows working-out while the fill is out, and a failed or capped fill leaves a card with no numbers and no second fill', async () => {
    let open!: () => void; resolveGate = new Promise(r => { open = r; });
    resolveNow = { ok: false, reason: 'cap', retryAfterSec: 3600 };
    reply = recipeReply;
    await st().send('a chicken bowl');
    expect(st().turns[1]!.recipe!.price).toEqual({ s: 'pricing' });
    await st().priceRecipe(1); // a second ask while one is out does nothing
    expect(resolved).toHaveLength(1);
    open();
    await vi.waitFor(() => expect(st().turns[1]!.recipe!.price?.s).toBe('failed'));
    expect(st().turns[1]!.recipe!.price).toEqual({ s: 'failed', reason: 'cap', retryAfterSec: 3600 });
    expect(resolved).toHaveLength(1);
  });
  it('asks again only when the person taps for it, never while the numbers are there', async () => {
    reply = recipeReply;
    await st().send('a chicken bowl');
    await vi.waitFor(() => expect(st().turns[1]!.recipe!.price?.s).toBe('failed'));
    resolveNow = { ok: true, lines: event.lines.map(matched), left: 3, max: 5 };
    await st().priceRecipe(1);
    expect(st().turns[1]!.recipe!.price?.s).toBe('done');
    await st().priceRecipe(1);
    expect(resolved).toHaveLength(2);
  });
  it('a new conversation cut in while the fill was out leaves nothing behind', async () => {
    let open!: () => void; resolveGate = new Promise(r => { open = r; });
    reply = recipeReply;
    await st().send('a chicken bowl');
    st().restart();
    resolveNow = { ok: true, lines: event.lines.map(matched), left: 3, max: 5 };
    open();
    await new Promise(r => setTimeout(r, 0));
    expect(st().turns).toEqual([]);
  });
  it('one fill per draft: an answer that counted nothing is never asked again, and a failed one is asked again only on the tap', async () => {
    resolveNow = { ok: true, lines: [{ line: 'x', status: 'none' }], left: 3, max: 5 };
    reply = recipeReply;
    await st().send('a chicken bowl');
    await vi.waitFor(() => expect(st().turns[1]!.recipe!.price?.s).toBe('none'));
    await st().priceRecipe(1);
    await st().priceRecipe(1);
    expect(resolved).toHaveLength(1);
  });
  it('a conversation reopened from History makes no fill by itself and offers the button; its numbers are not kept', async () => {
    const { toConversation } = await import('../lib/assistantHistory.js');
    const c = toConversation('c1', 1, [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', recipe: { event, tried: true, price: { s: 'done' } } } as never])!;
    expect(st().openConversation(c)).toBe(true);
    await new Promise(r => setTimeout(r, 0));
    expect(resolved).toEqual([]);
    expect(st().turns[1]!.recipe).toMatchObject({ event, tried: true });
    expect(st().turns[1]!.recipe!.price).toBeUndefined();
    resolveNow = { ok: true, lines: event.lines.map(matched), left: 3, max: 5 };
    await st().priceRecipe(1); // the person's tap
    expect(resolved).toHaveLength(1);
  });
  it('Discard and Saved are kept on the turn, and a discarded card is not priced', async () => {
    reply = recipeReply;
    await st().send('a chicken bowl');
    st().recipeSaved(1);
    expect(st().turns[1]!.recipe!.saved).toBe(true);
    st().discardRecipe(1);
    expect(st().turns[1]!.recipe!.gone).toBe(true);
    resolved.length = 0;
    await st().priceRecipe(1);
    expect(resolved).toEqual([]);
  });
});
