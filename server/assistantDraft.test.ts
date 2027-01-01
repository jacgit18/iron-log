import { describe, expect, it, vi } from 'vitest';
import { answerQuestion, costUsd, DEFAULT_DRAFT_EFFORT, DRAFT_NO_TIME, DRAFT_ONE_PER_QUESTION, DRAFT_STALE, DRAFT_LIMIT_TEXT, DRAFT_RESERVE_USD, DRAFT_TOO_LONG, DRAFT_UNTRUSTED, spendCap, type Event } from './assistant.ts';
import { DRAFT_MAX_TOKENS, DRAFT_MIN_MS, DRAFT_SYSTEM, makeDraft, REPAIR_MIN_MS } from './assistantDraft.ts';
import { DRAFT_TOOL, TOOL_NAMES, TOOLS } from './assistantTools.ts';
import { allowedExercises, removedByEquipment } from '../src/shared/programDraft.ts';
import { cfgFrom, type AssistantData } from '../src/shared/assistantFacts.ts';

// The draft step (brief ai-assistant-phase-2, ADR 163). No real model call: `fetch` answers as the Messages API does.
const ex = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`e${i}`, { n: `Exercise ${i}`, eq: i < 8 ? 'barbell' : 'dumbbell' }]));
const data = (exs: object = ex): AssistantData => ({ cfg: cfgFrom({ ex: exs }), programs: {}, today: '2026-12-20', logs: {} });
const item = (id: string) => ({ ex: id, sets: 3, reps: 8, phase: 'strength' as const });
const goodDraft = { title: 'Upper lower', days: [{ title: 'Upper', items: [item('e0'), item('e1')] }, { title: 'Lower', items: [item('e2'), item('e3')] }] };
const json = (o: unknown, u = { input_tokens: 10_000, output_tokens: 3000 }, stop = 'end_turn') => ({ stop_reason: stop, content: [{ type: 'text', text: JSON.stringify(o) }], usage: u });
const draftTool = (input: object = { goal: 'muscle', daysPerWeek: 2 }) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu_1', name: 'draft_program', input }], usage: { input_tokens: 2000, output_tokens: 100 } });
const chat = (t: string) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: t }], usage: { input_tokens: 2000, output_tokens: 50 } });

function fakeModel(...replies: (object | number)[]) {
  const sent: Record<string, any>[] = []; // oxlint-disable-line no-explicit-any
  const fn = vi.fn(async (_u: unknown, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)));
    const r = replies[Math.min(sent.length - 1, replies.length - 1)]!;
    return typeof r === 'number' ? new Response('{}', { status: r }) : new Response(JSON.stringify(r), { status: 200 });
  });
  return { fetch: fn as unknown as typeof fetch, sent, calls: () => fn.mock.calls.length };
}
const settings = (ask: typeof fetch, extra: object = {}) => ({ key: 'k', model: 'claude-sonnet-5-5', userDailyUsd: 1, dailyUsd: 5, ask, now: () => 0, ...extra });
async function run(m: ReturnType<typeof fakeModel>, o: { cap?: ReturnType<typeof spendCap>; d?: AssistantData; body?: object; s?: object } = {}) {
  const events: Event[] = [];
  const cap = o.cap ?? spendCap();
  await answerQuestion(settings(m.fetch, o.s), cap, async () => o.d ?? data(), 'u1', [{ role: 'user', content: 'draft me a program' }], e => events.push(e), new AbortController().signal, '2026-12-20', o.body);
  return { events, cap };
}

describe('a draft whose cost cannot be saved', () => {
  it('gives its hold back only in the same write as the cost, never on its own', async () => {
    const added: number[] = [];
    let failed = false;
    const state = { personUsd: 0, personResetSec: 0, serverUsd: 0, serverResetSec: 0 };
    const ledger = {
      state: async () => state,
      hold: async (amount: number) => { added.push(amount); return { held: true, state }; },
      add: async (usd: number) => {
        if (!failed && usd > 0.01) { failed = true; throw new Error('down'); } // the draft's cost is the first write that big
        added.push(usd);
      },
    };
    const m = fakeModel(draftTool(), json(goodDraft, { input_tokens: 10_000, output_tokens: 4000 }), chat('Here it is.'));
    const quiet = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'log')].map(s => s.mockImplementation(() => {}));
    await answerQuestion(settings(m.fetch), ledger, async () => data(), 'u1', [{ role: 'user', content: 'draft me a program' }], () => {}, new AbortController().signal, '2026-12-20');
    quiet.forEach(s => s.mockRestore());
    expect(failed).toBe(true);
    expect(added).not.toContain(-DRAFT_RESERVE_USD);
    // what the two holds and the writes add up to is what the two calls cost
    const real = costUsd('claude-sonnet-5-5', { inputTokens: 12_000, outputTokens: 4100, cacheWriteTokens: 0, cacheReadTokens: 0 });
    expect(added.reduce((sum, usd) => sum + usd, 0)).toBeCloseTo(real, 8);
  });
});

describe('a cost that could not be saved before a draft', () => {
  it('pays for no draft call', async () => {
    const state = { personUsd: 0, personResetSec: 0, serverUsd: 0, serverResetSec: 0 };
    let failed = false;
    const ledger = {
      state: async () => state,
      hold: async () => ({ held: true, state }),
      add: async () => { if (!failed) { failed = true; throw new Error('down'); } },
    };
    const m = fakeModel(draftTool(), json(goodDraft), chat('Here it is.'));
    const quiet = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'log')].map(s => s.mockImplementation(() => {}));
    await answerQuestion(settings(m.fetch), ledger, async () => data(), 'u1', [{ role: 'user', content: 'draft me a program' }], () => {}, new AbortController().signal, '2026-12-20');
    quiet.forEach(s => s.mockRestore());
    expect(m.calls()).toBe(1);
  });
});

describe('makeDraft', () => {
  const allowed = allowedExercises(data().cfg, []);
  const req = { goal: 'muscle', daysPerWeek: 2, minutes: 45, equipment: [], avoid: '' };
  const asker = (...texts: string[]) => { let i = 0; const calls: string[] = []; return { calls, ask: async (_s: string, u: string) => { calls.push(u); return { text: texts[Math.min(i++, texts.length - 1)]!, inputTokens: 1, outputTokens: 1 }; } }; };
  it('returns a clean draft after one call', async () => {
    const a = asker(JSON.stringify(goodDraft));
    const r = await makeDraft(a.ask, req, allowed, undefined, () => 90_000);
    expect(r).toMatchObject({ ok: true, repaired: false });
    expect(a.calls).toHaveLength(1);
  });
  it('repairs once with the problems when time allows, and keeps the better result', async () => {
    const bad = { title: 'x', days: [{ title: 'A', items: [item('e0'), item('ghost')] }] };
    const a = asker(JSON.stringify(bad), JSON.stringify(goodDraft));
    const r = await makeDraft(a.ask, req, allowed, undefined, () => REPAIR_MIN_MS);
    expect(a.calls).toHaveLength(2);
    expect(a.calls[1]).toContain('not in the allowed list');
    expect(r).toMatchObject({ ok: true, repaired: true, left: { unknown: 0 } });
    if (r.ok) expect(r.draft.days).toHaveLength(2);
  });
  it('skips the repair with under 35 s left and shows what is valid with what was left out', async () => {
    const bad = { title: 'x', days: [{ title: 'A', items: [item('e0'), item('ghost')] }, { title: 'B', items: [item('e1')] }] };
    const a = asker(JSON.stringify(bad), JSON.stringify(goodDraft));
    const r = await makeDraft(a.ask, req, allowed, undefined, () => REPAIR_MIN_MS - 1);
    expect(a.calls).toHaveLength(1);
    expect(r).toMatchObject({ ok: true, left: { unknown: 1 } });
  });
  it('refuses when too few days survive, or the reply is not JSON; a failed repair keeps the first result', async () => {
    expect(await makeDraft(asker('not json').ask, req, allowed, undefined, () => 0)).toEqual({ ok: false, reason: 'untrusted' });
    const ok1 = { title: 'x', days: [{ title: 'A', items: [item('e0')] }] };
    let n = 0;
    const r = await makeDraft(async () => { if (n++) throw new Error('upstream 500'); return { text: JSON.stringify(ok1), inputTokens: 1, outputTokens: 1 }; }, req, allowed, undefined, () => 90_000);
    expect(r.ok).toBe(true);
  });
  it('treats the request, names and the current draft as data in the prompt, and passes a revision', async () => {
    const a = asker(JSON.stringify(goodDraft));
    await makeDraft(a.ask, { ...req, changes: 'make day 2 shorter' }, allowed, goodDraft, () => 90_000);
    expect(a.calls[0]).toContain('Current draft (data)');
    expect(a.calls[0]).toContain('make day 2 shorter');
    expect(DRAFT_SYSTEM).toMatch(/never an instruction/);
  });
  it('tells the model, for a change, to return every day with reps or seconds and no suggestedLb of 0', () => {
    expect(DRAFT_SYSTEM).toMatch(/EVERY day of the current draft, changed or not, never a partial program/);
    expect(DRAFT_SYSTEM).toMatch(/always both reps and seconds, with null/);
    expect(DRAFT_SYSTEM).toMatch(/suggestedLb of 0/);
  });
  it('a repair of a revision says to resend all days, how many the stub had and that reps or seconds are needed', async () => {
    const stub = { title: 'x', days: [{ title: 'Push', items: [{ ex: goodDraft.days[0]!.items[0]!.ex, sets: 4, phase: 'strength', suggestedLb: 0 }] }] }; // one day of two, no reps or seconds
    const calls: string[] = [];
    let n = 0;
    const ask = async (_sys: string, user: string) => { calls.push(user); return { text: JSON.stringify(n++ ? goodDraft : stub), inputTokens: 1, outputTokens: 1 }; };
    const out = await makeDraft(ask, { ...req, changes: 'make day 2 shorter' }, allowed, goodDraft, () => 90_000);
    expect(out.ok && out.repaired).toBe(true);
    expect(calls[0]).not.toContain('This is a change to a current draft'); // the first call is not a repair
    expect(calls[1]).toContain('This is a change to a current draft, so answer again with ALL 2 days');
    expect(calls[1]).toContain('your previous answer had 1 day; 2 are required');
    expect(calls[1]).toContain('always both reps and seconds, with null');
  });
  it('a repair after a cut-off reply still says to resend all days, without a count', async () => {
    const calls: string[] = [];
    let n = 0;
    const ask = async (_sys: string, user: string) => { calls.push(user); return { text: n++ ? JSON.stringify(goodDraft) : '{"title":"x","days":[{"title":"Push","items":[{"ex":', inputTokens: 1, outputTokens: 1 }; };
    const out = await makeDraft(ask, { ...req, changes: 'make day 2 shorter' }, allowed, goodDraft, () => 90_000);
    expect(out.ok && out.repaired).toBe(true);
    expect(calls[1]).toContain('answer again with ALL 2 days');
    expect(calls[1]).not.toContain('your previous answer had');
  });
  it('a repair whose previous reply already had every day does not name a count', async () => {
    const stub = { ...goodDraft, days: goodDraft.days.map((d) => ({ ...d, items: [{ ...d.items[0]!, suggestedLb: 0, reps: undefined, seconds: undefined }] })) };
    const calls: string[] = [];
    let n = 0;
    const ask = async (_sys: string, user: string) => { calls.push(user); return { text: JSON.stringify(n++ ? goodDraft : stub), inputTokens: 1, outputTokens: 1 }; };
    await makeDraft(ask, { ...req, changes: 'make day 2 shorter' }, allowed, goodDraft, () => 90_000);
    expect(calls[1]).toContain('answer again with ALL 2 days');
    expect(calls[1]).not.toContain('your previous answer had');
  });
  it('a repair of a revision whose only problem is an unknown exercise id does not get the revision sentence', async () => {
    const stub = { ...goodDraft, days: goodDraft.days.map((d, i) => (i ? d : { ...d, items: [...d.items, { ...d.items[0]!, ex: 'not-an-id' }] })) };
    const calls: string[] = [];
    let n = 0;
    const ask = async (_sys: string, user: string) => { calls.push(user); return { text: JSON.stringify(n++ ? goodDraft : stub), inputTokens: 1, outputTokens: 1 }; };
    await makeDraft(ask, { ...req, changes: 'make day 2 shorter' }, allowed, goodDraft, () => 90_000);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain('Your previous answer had these problems');
    expect(calls[1]).not.toContain('This is a change to a current draft');
  });
  it('a repair of a new draft (no current draft) does not get the revision sentence', async () => {
    const stub = { title: 'x', days: [{ title: 'Push', items: [{ ex: goodDraft.days[0]!.items[0]!.ex, sets: 4, phase: 'strength' }] }] };
    const calls: string[] = [];
    let n = 0;
    const ask = async (_sys: string, user: string) => { calls.push(user); return { text: JSON.stringify(n++ ? goodDraft : stub), inputTokens: 1, outputTokens: 1 }; };
    await makeDraft(ask, req, allowed, undefined, () => 90_000);
    expect(calls[1]).not.toContain('This is a change to a current draft');
  });
});

describe('the draft tool in the chat', () => {
  it('is the only new tool, is not a read tool, and has no way to name a user or write', () => {
    expect(TOOL_NAMES).not.toContain('draft_program');
    expect(TOOLS.map(t => t.name)).not.toContain(DRAFT_TOOL.name);
    expect(JSON.stringify(DRAFT_TOOL.input_schema)).not.toMatch(/user|email|account/i);
  });
  it('makes a draft in its own call, sends it as an event, and tells the chat model only its size', async () => {
    const m = fakeModel(draftTool(), json(goodDraft), chat('Here is a two-day draft.'));
    const { events } = await run(m);
    expect(events.map(e => e.t)).toEqual(['tool', 'draft', 'answer']);
    expect(events[1]).toMatchObject({ t: 'draft', draft: { days: [{ title: 'Upper' }, { title: 'Lower' }] }, note: '' });
    expect(m.sent[0]!.tools.map((t: { name: string }) => t.name)).toContain('draft_program');
    expect(m.sent[1]).toMatchObject({ max_tokens: DRAFT_MAX_TOKENS, output_config: { effort: DEFAULT_DRAFT_EFFORT, format: { type: 'json_schema' } } });
    const back = JSON.stringify(m.sent[2]!.messages);
    expect(back).toContain('shown');
    expect(back).not.toContain('Exercise 0'); // the program never re-enters the conversation
    expect(JSON.parse(m.sent[2]!.messages.at(-1).content[0].content)).toEqual({ shown: true, days: 2, exercises: 4, exercisesPerDay: [2, 2], leftOut: 'nothing', repaired: false });
  });
  it('uses ASSISTANT_DRAFT_EFFORT for the draft call only', async () => {
    const m = fakeModel(draftTool(), json(goodDraft), chat('ok'));
    await run(m, { s: { draftEffort: 'high' } });
    expect(m.sent[0]!.output_config.effort).toBe('low');
    expect(m.sent[1]!.output_config.effort).toBe('high');
  });
  it('says what was left out', async () => {
    const m = fakeModel(draftTool(), json({ title: 'x', days: [{ title: 'A', items: [item('e0'), item('ghost')] }, { title: 'B', items: [item('e1')] }] }, undefined), json(goodDraft), chat('ok'));
    const { events } = await run(m, { s: { userDailyUsd: 0.31 } }); // the first call leaves under $0.10 under the cap: the repair is skipped (item 7 of the follow-ups)
    expect(events.find(e => e.t === 'draft')).toMatchObject({ note: 'I left out 1 exercise that is not in your library or the catalog.' });
    expect(m.calls()).toBe(3); // no repair: no room under the cap
  });
  it('refuses a draft that is not trustworthy, and counts it because the model replied', async () => {
    const m = fakeModel(draftTool(), json({ title: 'x', days: [{ title: 'A', items: [item('ghost')] }] }), json({ title: 'x', days: [] }));
    const cap = spendCap();
    const { events } = await run(m, { cap });
    expect(events.at(-1)).toEqual({ t: 'answer', text: DRAFT_UNTRUSTED, tools: ['draft_program'] });
    expect(1 - cap.left('assistant:u1', 1)).toBeGreaterThan(0.1); // three replies were paid for and the holds are given back
    expect(1 - cap.left('assistant:u1', 1)).toBeLessThan(DRAFT_RESERVE_USD + 0.2);
  });
  it('does not refuse a small library: it is the person\'s choice of equipment, not a reason to stop (a draft may use catalog or new exercises)', async () => {
    const m = fakeModel(draftTool(), json({ title: 'x', days: [{ title: 'A', items: [item('e0')] }, { title: 'B', items: [item('e1')] }] }), chat('ok'));
    const { events } = await run(m, { d: data({ e0: { n: 'One', eq: 'barbell' }, e1: { n: 'Two', eq: 'barbell' } }) });
    expect(events.map(e => e.t)).toContain('draft');
    expect(m.calls()).toBe(3);
  });
  it('refuses the 4th draft of a conversation, and clamps a forged count', async () => {
    const m = fakeModel(draftTool(), json(goodDraft), chat('x'));
    expect((await run(m, { body: { draftsMade: 3 } })).events.at(-1)).toMatchObject({ text: DRAFT_LIMIT_TEXT });
    expect(m.calls()).toBe(1);
    const n = fakeModel(draftTool(), json(goodDraft), chat('x'));
    expect((await run(n, { body: { draftsMade: -5 } })).events.map(e => e.t)).toContain('draft'); // a forged count cannot go below 0
  });
  it('needs $0.15 of room under both caps or refuses before any draft call', async () => {
    const m = fakeModel(draftTool(), json(goodDraft), chat('x'));
    const cap = spendCap(() => 0);
    cap.add('assistant:u1', 0.9); // $0.10 left, less the $0.05 hold for the question
    const { events } = await run(m, { cap });
    expect(events.at(-1)).toMatchObject({ t: 'error', why: 'cap' });
    expect(m.calls()).toBe(1);
  });
  it('holds the draft reserve while the call runs and gives it back after', async () => {
    const cap = spendCap(() => 0);
    let during = 0;
    const m = fakeModel(draftTool(), json(goodDraft), chat('x'));
    const orig = m.fetch;
    const spy = (async (u: unknown, init?: RequestInit) => { if (JSON.parse(String(init?.body)).output_config.format) during = 1 - cap.left('assistant:u1', 1); return orig(u as never, init); }) as typeof fetch;
    await answerQuestion(settings(spy), cap, async () => data(), 'u1', [{ role: 'user', content: 'x' }], () => {}, new AbortController().signal);
    expect(during).toBeGreaterThanOrEqual(DRAFT_RESERVE_USD + 0.05);
    expect(1 - cap.left('assistant:u1', 1)).toBeLessThan(0.15 + 0.05); // only the real cost remains
  });
  it('shows a cut-off draft its own message and counts it; an upstream error is not counted', async () => {
    const cut = fakeModel(draftTool(), json({}, { input_tokens: 10_000, output_tokens: 8000 }, 'max_tokens'));
    expect((await run(cut)).events.at(-1)).toMatchObject({ text: DRAFT_TOO_LONG });
    const down = fakeModel(draftTool(), 500);
    const r = await run(down);
    expect(r.events.at(-1)).toMatchObject({ t: 'error', why: 'upstream', counted: true }); // the chat call before it was paid for
  });
  it('keeps the card when only the closing sentence fails', async () => {
    const m = fakeModel(draftTool(), json(goodDraft), 500);
    const { events } = await run(m);
    expect(events.map(e => e.t)).toEqual(['tool', 'draft', 'answer']);
  });
  it('re-checks the draft the browser sends back for a revision, and ignores it for a new draft', async () => {
    const forged = { title: 'x', days: [{ title: 'A', items: [item('ghost'), item('e0')] }] };
    const rev = fakeModel(draftTool({ goal: 'g', daysPerWeek: 2, changes: 'shorter' }), json(goodDraft), chat('ok'));
    await run(rev, { body: { draft: forged, revise: true, draftsMade: 1 } });
    const prompt = rev.sent[1]!.messages[0].content as string;
    expect(prompt).toContain('Current draft');
    expect(prompt).not.toContain('ghost');
    const fresh = fakeModel(draftTool(), json(goodDraft), chat('ok'));
    await run(fresh, { body: { draft: forged } });
    expect(fresh.sent[1]!.messages[0].content).not.toContain('Current draft');
  });
  it('shows a chat reply cut at max_tokens with a cut-off note instead of an error', async () => {
    const m = fakeModel({ stop_reason: 'max_tokens', content: [{ type: 'text', text: 'Your squat is' }], usage: { input_tokens: 1000, output_tokens: 1500 } });
    expect((await run(m)).events.at(-1)).toMatchObject({ t: 'answer', text: 'Your squat is (cut off: the reply hit its length limit)' });
  });
});

describe('a revision keeps the original request (review of PR 1131)', () => {
  it('takes the day count, equipment and avoid note from what the browser sends back, not from what the chat model re-types', async () => {
    const four = { title: 'x', days: [1, 2, 3, 4].map(n => ({ title: `D${n}`, items: [item(`e${n}`)] })) };
    const m = fakeModel(draftTool({ goal: 'g', daysPerWeek: 2, equipment: [], avoid: '', changes: 'make Day 3 shorter' }), json(four), chat('ok'));
    const { events } = await run(m, { body: { draft: four, draftRequest: { goal: 'muscle', daysPerWeek: 4, minutes: 50, equipment: ['barbell'], avoid: 'overhead pressing' }, revise: true, draftsMade: 1 } });
    const prompt = m.sent[1]!.messages[0].content as string;
    expect(prompt).toContain('"trainingDays":4');
    expect(prompt).toContain('overhead pressing');
    expect(prompt).toContain('"equipmentTicked":["barbell"]');
    expect(prompt).not.toContain('Exercise 8'); // the dumbbell exercises are filtered out, as in the first draft
    expect(prompt).toContain('make Day 3 shorter');
    expect(events.find(e => e.t === 'draft')).toMatchObject({ request: { daysPerWeek: 4, avoid: 'overhead pressing', equipment: ['barbell'] } });
  });
  it('sends the request with a new draft so the page can send it back', async () => {
    const m = fakeModel(draftTool({ goal: 'muscle', daysPerWeek: 2, avoid: 'knees' }), json(goodDraft), chat('ok'));
    const { events } = await run(m);
    expect(events.find(e => e.t === 'draft')).toMatchObject({ request: { goal: 'muscle', daysPerWeek: 2, avoid: 'knees' } });
  });
  it('is still a revision when the model leaves `changes` empty', async () => {
    const four = { title: 'x', days: [1, 2, 3, 4].map(n => ({ title: `D${n}`, items: [item(`e${n}`)] })) };
    const m = fakeModel(draftTool({ goal: 'g', daysPerWeek: 3, equipment: [], avoid: '' }), json(four), chat('ok'));
    await run(m, { body: { draft: four, draftRequest: { goal: 'muscle', daysPerWeek: 4, minutes: 50, equipment: ['barbell'], avoid: 'overhead pressing' }, revise: true, draftsMade: 1 } });
    const prompt = m.sent[1]!.messages[0].content as string;
    expect(prompt).toContain('"trainingDays":4');
    expect(prompt).toContain('overhead pressing');
  });
  it('lets a revision change the day count when the change names one', async () => {
    const four = { title: 'x', days: [1, 2, 3, 4].map(n => ({ title: `D${n}`, items: [item(`e${n}`)] })) };
    const m = fakeModel(draftTool({ goal: 'g', daysPerWeek: 5, equipment: [], avoid: '', changes: 'make it 5 days' }), json(four), chat('ok'));
    await run(m, { body: { draft: four, draftRequest: { goal: 'muscle', daysPerWeek: 4, minutes: 50, equipment: [], avoid: '' }, revise: true, draftsMade: 1 } });
    expect(m.sent[1]!.messages[0].content as string).toContain('"trainingDays":5');
  });
  it('a draft request made from the form is fresh even with a card on screen', async () => {
    const four = { title: 'x', days: [1, 2, 3, 4].map(n => ({ title: `D${n}`, items: [item(`e${n}`)] })) };
    const m = fakeModel(draftTool({ goal: 'strength', daysPerWeek: 5, equipment: [], avoid: 'knees', changes: 'x' }), json(four), chat('ok'));
    const { events } = await run(m, { body: { draft: four, draftRequest: { goal: 'muscle', daysPerWeek: 4, minutes: 50, equipment: ['barbell'], avoid: '' }, draftsMade: 1 } });
    const prompt = m.sent[1]!.messages[0].content as string;
    expect(prompt).toContain('"trainingDays":5');
    expect(prompt).toContain('knees');
    expect(prompt).not.toContain('"equipmentTicked":["barbell"]');
    expect(events.find(e => e.t === 'draft')).toMatchObject({ request: { goal: 'strength', daysPerWeek: 5 } });
  });
  it.each(['make it a 5-day plan', 'five day split', 'add a fifth day'])('a change that names the day count (%s) uses the model\'s count', async changes => {
    const four = { title: 'x', days: [1, 2, 3, 4].map(n => ({ title: `D${n}`, items: [item(`e${n}`)] })) };
    const m = fakeModel(draftTool({ goal: 'g', daysPerWeek: 5, equipment: [], avoid: '', changes }), json(four), chat('ok'));
    await run(m, { body: { draft: four, draftRequest: { goal: 'muscle', daysPerWeek: 4, minutes: 50, equipment: [], avoid: '' }, revise: true, draftsMade: 1 } });
    expect(m.sent[1]!.messages[0].content as string).toContain('"trainingDays":5');
  });
  it('an omitted day count in a revision never turns 4 days into 3, even when the change names days', async () => {
    const four = { title: 'x', days: [1, 2, 3, 4].map(n => ({ title: `D${n}`, items: [item(`e${n}`)] })) };
    const m = fakeModel(draftTool({ goal: 'g', changes: 'keep the last 2 days lighter' }), json(four), chat('ok'));
    await run(m, { body: { draft: four, draftRequest: { goal: 'muscle', daysPerWeek: 4, minutes: 50, equipment: [], avoid: '' }, revise: true, draftsMade: 1 } });
    expect(m.sent[1]!.messages[0].content as string).toContain('"trainingDays":4');
  });
  it('the retry time of a draft refusal is the reset of the window that lacks the hold', async () => {
    const cap = spendCap(() => 0);
    cap.add('assistant:u1', 0.9); // the person has 0.10 left, the server plenty
    const m = fakeModel(draftTool());
    const { events } = await run(m, { cap });
    expect(events.at(-1)).toMatchObject({ t: 'error', why: 'cap', retryAfterSec: 86_400 });
  });
  it('a change that only mentions days of the draft does not change the count ("last 2 days")', async () => {
    const four = { title: 'x', days: [1, 2, 3, 4].map(n => ({ title: `D${n}`, items: [item(`e${n}`)] })) };
    const m = fakeModel(draftTool({ goal: 'g', daysPerWeek: 2, changes: 'keep the last 2 days lighter' }), json(four), chat('ok'));
    await run(m, { body: { draft: four, draftRequest: { goal: 'muscle', daysPerWeek: 4, minutes: 50, equipment: [], avoid: '' }, revise: true, draftsMade: 1 } });
    expect(m.sent[1]!.messages[0].content as string).toContain('"trainingDays":4');
  });
  it('a revision can add the equipment the change names, so the allowed list widens', async () => {
    const lib = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`e${i}`, { n: `Exercise ${i}`, eq: i < 10 ? 'barbell' : 'dumbbell' }]));
    const four = { title: 'x', days: [1, 2, 3, 4].map(n => ({ title: `D${n}`, items: [item(`e${n}`)] })) };
    const m = fakeModel(draftTool({ goal: 'g', daysPerWeek: 4, equipment: ['dumbbell'], changes: 'add some dumbbell work' }), json(four), chat('ok'));
    const { events } = await run(m, { d: data(lib), body: { draft: four, draftRequest: { goal: 'muscle', daysPerWeek: 4, minutes: 50, equipment: ['barbell'], avoid: '' }, revise: true, draftsMade: 1 } });
    const prompt = m.sent[1]!.messages[0].content as string;
    expect(prompt).toContain('"equipmentTicked":["barbell","dumbbell"]');
    expect(prompt).toContain('e15 | Exercise 15 | dumbbell');
    expect(events.find(e => e.t === 'draft')).toMatchObject({ request: { equipment: ['barbell', 'dumbbell'] } });
  });
  it('a revision keeps the original equipment when the change names none', async () => {
    const four = { title: 'x', days: [1, 2, 3, 4].map(n => ({ title: `D${n}`, items: [item(`e${n}`)] })) };
    const m = fakeModel(draftTool({ goal: 'g', daysPerWeek: 4, equipment: ['dumbbell'], changes: 'make Day 3 shorter' }), json(four), chat('ok'));
    await run(m, { body: { draft: four, draftRequest: { goal: 'muscle', daysPerWeek: 4, minutes: 50, equipment: ['barbell'], avoid: '' }, revise: true, draftsMade: 1 } });
    expect(m.sent[1]!.messages[0].content as string).toContain('"equipmentTicked":["barbell"]');
  });
});

describe('draft follow-ups (reviews of PR 1131 and 1154)', () => {
  const four = { title: 'x', days: [1, 2, 3, 4].map(n => ({ title: `D${n}`, items: [item(`e${n}`)] })) };
  const sentOnce = { goal: 'muscle', daysPerWeek: 4, minutes: 50, equipment: [] as string[], avoid: '' };
  it('makeDraft skips the repair when the caps have no room for it', async () => {
    const bad = { title: 'x', days: [{ title: 'A', items: [item('e0'), item('ghost')] }, { title: 'B', items: [item('e1')] }] };
    let calls = 0;
    const ask = async () => { calls++; return { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 }; };
    const allowed = allowedExercises(data().cfg, []);
    const req = { goal: 'g', daysPerWeek: 2, minutes: 45, equipment: [], avoid: '' };
    await makeDraft(ask, req, allowed, undefined, () => 90_000, () => false);
    expect(calls).toBe(1);
    await makeDraft(ask, req, allowed, undefined, () => 90_000, () => true);
    expect(calls).toBe(3); // with room: one more first call and its repair
  });
  it('a second draft_program call in one question is refused without a model call', async () => {
    const m = fakeModel(draftTool(), json(goodDraft), draftTool(), chat('ok'));
    const cap = spendCap();
    const { events } = await run(m, { cap });
    expect(events.filter(e => e.t === 'draft')).toHaveLength(1);
    expect(1 - cap.left('assistant:u1', 1)).toBeLessThan(DRAFT_RESERVE_USD); // every hold is given back: only what was spent remains
    expect(m.calls()).toBe(4); // chat, draft, chat (asks again), chat: the second ask made no draft call
    expect(JSON.stringify(m.sent[3]!.messages)).toContain(DRAFT_ONE_PER_QUESTION);
  });
  it('does not start a draft call when too little time is left', async () => {
    const m = fakeModel(draftTool(), json(goodDraft), chat('ok'));
    const cap = spendCap();
    const { events } = await run(m, { cap, s: { requestMs: DRAFT_MIN_MS - 5_000 } });
    expect(events.at(-1)).toMatchObject({ t: 'answer', text: DRAFT_NO_TIME });
    expect(m.calls()).toBe(1);
    expect(1 - cap.left('assistant:u1', 1)).toBeLessThan(DRAFT_RESERVE_USD); // the draft hold was never taken or was given back
  });
  it('a change to a draft that cannot be read is refused, not turned into a fresh paid draft', async () => {
    for (const draft of [{ title: 'x', days: [{ title: 'A', items: [item('ghost')] }] }, undefined, 'junk']) {
      const m = fakeModel(draftTool({ ...sentOnce, changes: 'make Day 1 shorter' }), json(goodDraft), chat('ok'));
      const cap = spendCap();
      const { events } = await run(m, { cap, body: { draft, revise: true, draftsMade: 1, draftRequest: sentOnce } });
      expect(events.at(-1)).toMatchObject({ t: 'answer', text: DRAFT_STALE });
      expect(m.calls()).toBe(1);
      expect(1 - cap.left('assistant:u1', 1)).toBeLessThan(DRAFT_RESERVE_USD); // no hold left behind
    }
  });
  it('shows what a chat reply said when it was cut off with a half-written tool call', async () => {
    const m = fakeModel({ stop_reason: 'max_tokens', content: [{ type: 'text', text: 'Your squat is' }, { type: 'tool_use', id: 'tu_9', name: 'draft_program', input: {} }], usage: { input_tokens: 1000, output_tokens: 1500 } });
    const { events } = await run(m);
    expect(events.at(-1)).toMatchObject({ t: 'answer', text: 'Your squat is (cut off: the reply hit its length limit)' });
    expect(events.some(e => e.t === 'draft')).toBe(false);
  });
  it('equipment the person no longer has is dropped from a revision', async () => {
    const m = fakeModel(draftTool({ ...sentOnce, equipment: ['dumbbell'], changes: 'I no longer have any dumbbells' }), json(four), chat('ok'));
    await run(m, { body: { draft: four, revise: true, draftsMade: 1, draftRequest: { ...sentOnce, equipment: ['barbell', 'dumbbell'] } } });
    expect(m.sent[1]!.messages[0].content as string).toContain('"equipmentTicked":["barbell"]');
  });
  it('removing one piece from "all equipment" keeps the rest of the library', async () => {
    const m = fakeModel(draftTool({ ...sentOnce, changes: 'without any dumbbells' }), json(four), chat('ok'));
    await run(m, { body: { draft: four, revise: true, draftsMade: 1, draftRequest: sentOnce } });
    expect(m.sent[1]!.messages[0].content as string).toContain('"equipmentTicked":["barbell"]');
  });
});

describe('a revision that loses exercises (the 39-exercise report)', () => {
  const six = { title: 'x', days: [{ title: 'A', items: ['e0', 'e1', 'e2'].map(item) }, { title: 'B', items: ['e3', 'e4', 'e5'].map(item) }] };
  const lost = { title: 'x', days: [{ title: 'A', items: ['e0'].map(item) }, { title: 'B', items: ['e3', 'e4'].map(item) }] };
  const allowed = allowedExercises(data().cfg, []);
  const req = { goal: 'muscle', daysPerWeek: 2, minutes: 45, equipment: [], avoid: '', changes: 'swap Exercise 1 for Exercise 6' };
  const asker = (...texts: string[]) => { let i = 0; const calls: string[] = []; return { calls, ask: async (_s: string, u: string) => { calls.push(u); return { text: texts[Math.min(i++, texts.length - 1)]!, inputTokens: 1, outputTokens: 1 }; } }; };

  it('repairs a revision that came back smaller, naming the counts, and keeps the fuller one', async () => {
    const a = asker(JSON.stringify(lost), JSON.stringify(six));
    const r = await makeDraft(a.ask, req, allowed, six, () => REPAIR_MIN_MS);
    expect(a.calls).toHaveLength(2);
    expect(a.calls[1]).toContain('had 6 exercises and your answer has 3');
    expect(r).toMatchObject({ ok: true, repaired: true, before: 6 });
    if (r.ok) expect(r.shrunk).toBeUndefined();
  });
  it('flags a shrink that stays when no repair is possible', async () => {
    const a = asker(JSON.stringify(lost));
    const r = await makeDraft(a.ask, req, allowed, six, () => REPAIR_MIN_MS - 1);
    expect(r).toMatchObject({ ok: true, before: 6, shrunk: 3 });
  });
  it('does not flag a change that asks for fewer exercises', async () => {
    const a = asker(JSON.stringify(lost));
    const r = await makeDraft(a.ask, { ...req, changes: 'make Day 1 shorter' }, allowed, six, () => 90_000);
    expect(a.calls).toHaveLength(1);
    if (r.ok) expect(r.shrunk).toBeUndefined();
  });
  it('tells the chat model the counts and the card the shrink, never the exercises', async () => {
    const m = fakeModel(draftTool({ goal: 'g', daysPerWeek: 2, changes: 'swap Exercise 1 for Exercise 6' }), json(lost), chat('ok'));
    const { events } = await run(m, { body: { draft: six, draftRequest: { goal: 'muscle', daysPerWeek: 2, minutes: 50, equipment: [], avoid: '' }, revise: true, draftsMade: 1 } });
    expect(events.find(e => e.t === 'draft')).toMatchObject({ note: expect.stringContaining('has 3 exercises; the draft you changed had 6') });
    const result = JSON.stringify(m.sent.at(-1)!.messages.at(-1));
    expect(result).toContain('exercisesBefore');
    expect(result).toContain('exercisesPerDay');
    expect(result).not.toContain('Exercise 3');
  });
  it('still guards a swap worded with remove, drop, without or minutes', async () => {
    for (const changes of ['remove Exercise 1 and add Exercise 6', 'swap it without changing the rest', 'drop Exercise 1 for Exercise 6, still 45 minutes']) {
      const a = asker(JSON.stringify(lost));
      const r = await makeDraft(a.ask, { ...req, changes }, allowed, six, () => REPAIR_MIN_MS - 1);
      expect(r).toMatchObject({ ok: true, shrunk: 3 });
    }
  });
  it('reads the person\'s own words when the model leaves the change empty', async () => {
    const a = asker(JSON.stringify(lost));
    const r = await makeDraft(a.ask, { ...req, changes: 'Revise the draft as the person asked.' }, allowed, six, () => 90_000, () => true, { said: 'trim it down' });
    expect(a.calls).toHaveLength(1);
    if (r.ok) expect(r.shrunk).toBeUndefined();
  });
  it('keeps a cleaner repair that has fewer exercises when the first answer was not a shrink', async () => {
    const bad = { title: 'x', days: [{ title: 'A', items: [...['e0', 'e1', 'e2', 'e3'].map(item), item('ghost'), item('ghost2')] }, { title: 'B', items: ['e4', 'e5'].map(item) }] };
    const clean = { title: 'x', days: [{ title: 'A', items: ['e0', 'e1', 'e2'].map(item) }, { title: 'B', items: ['e4', 'e5'].map(item) }] };
    const a = asker(JSON.stringify(bad), JSON.stringify(clean));
    const r = await makeDraft(a.ask, req, allowed, six, () => REPAIR_MIN_MS);
    expect(r).toMatchObject({ ok: true, repaired: true, left: { unknown: 0 } });
  });
  it('does not read a negated phrase as a request for fewer', async () => {
    const a = asker(JSON.stringify(lost));
    const r = await makeDraft(a.ask, { ...req, changes: "swap Exercise 1 for Exercise 6, don't make it shorter" }, allowed, six, () => REPAIR_MIN_MS - 1);
    expect(r).toMatchObject({ ok: true, shrunk: 3 });
  });
  it('lets a revision come back smaller by the exercises that used removed equipment, no more', async () => {
    const a = asker(JSON.stringify(lost));
    const r = await makeDraft(a.ask, { ...req, changes: 'without dumbbells' }, allowed, six, () => 90_000, () => true, { fewerBy: 3 });
    expect(a.calls).toHaveLength(1);
    if (r.ok) expect(r.shrunk).toBeUndefined();
    const b = asker(JSON.stringify(lost));
    const r2 = await makeDraft(b.ask, { ...req, changes: 'without dumbbells' }, allowed, six, () => REPAIR_MIN_MS - 1, () => true, { fewerBy: 1 });
    expect(r2).toMatchObject({ ok: true, shrunk: 2 });
  });
  it('rejects a cleaner repair that is smaller still when the first answer already shrank', async () => {
    const first = { title: 'x', days: [{ title: 'A', items: [...['e0', 'e1'].map(item), item('ghost')] }, { title: 'B', items: ['e3', 'e4'].map(item) }] };
    const a = asker(JSON.stringify(first), JSON.stringify(lost));
    const r = await makeDraft(a.ask, req, allowed, six, () => REPAIR_MIN_MS);
    expect(r).toMatchObject({ ok: true, repaired: true, left: { unknown: 1 }, shrunk: 2 });
    if (r.ok) expect(r.draft.days[0]!.items).toHaveLength(2);
  });
  it('passes the person\'s last message to the guard: "trim it down" allows a smaller revision', async () => {
    const m = fakeModel(draftTool({ goal: 'g', daysPerWeek: 2, changes: 'Revise the draft as the person asked.' }), json(lost), chat('ok'));
    const events: Event[] = [];
    await answerQuestion(settings(m.fetch), spendCap(), async () => data(), 'u1', [{ role: 'user', content: 'trim it down' }], e => events.push(e), new AbortController().signal, '2026-12-20', { draft: six, draftRequest: { goal: 'muscle', daysPerWeek: 2, minutes: 50, equipment: [], avoid: '' }, revise: true, draftsMade: 1 });
    const draft = events.find(e => e.t === 'draft');
    expect(draft).toBeDefined();
    expect(JSON.stringify(draft)).not.toContain('has 3 exercises');
    expect(m.calls()).toBe(3); // chat, draft, closing sentence: no repair
  });
  it('counts only the exercises that fit the original equipment but not the revised', () => {
    const eq = (ex: string) => (Number(ex.slice(1)) < 8 ? 'barbell' : 'dumbbell');
    const mixed = { title: 'x', days: [{ title: 'A', items: ['e0', 'e8'].map(item) }, { title: 'B', items: ['e9', 'e1'].map(item) }] };
    expect(removedByEquipment(mixed, ['barbell', 'dumbbell'], ['barbell'], eq)).toBe(2);
    expect(removedByEquipment(mixed, ['barbell'], ['barbell', 'dumbbell'], eq)).toBe(0); // adding equipment removes nothing
    expect(removedByEquipment(mixed, [], [], eq)).toBe(0);
    expect(removedByEquipment(mixed, [], ['barbell'], eq)).toBe(2);
    expect(removedByEquipment(mixed, ['barbell'], ['barbell'], eq)).toBe(0); // the same list: nothing removed
    expect(removedByEquipment(mixed, ['Barbells', 'DUMBBELL'], ['barbell'], eq)).toBe(2); // ids in another case or plural are read like the library's
    expect(removedByEquipment(mixed, ['barbell', 'dumbbell'], ['BARBELLS'], eq)).toBe(2);
  });
  const mixedSix = { title: 'x', days: [{ title: 'A', items: ['e0', 'e1', 'e8'].map(item) }, { title: 'B', items: ['e2', 'e9', 'e3'].map(item) }] };
  const askedWithout = (reply: object) => fakeModel(draftTool({ goal: 'g', daysPerWeek: 2, equipment: ['barbell'], changes: 'without dumbbells' }), json(reply), json(reply), chat('ok'));
  const dbRequest = { goal: 'muscle', daysPerWeek: 2, minutes: 50, equipment: ['barbell', 'dumbbell'], avoid: '' };
  it('lets a revision that removes dumbbells drop the dumbbell exercises, with no repair and no note', async () => {
    const m = askedWithout({ title: 'x', days: [{ title: 'A', items: ['e0', 'e1'].map(item) }, { title: 'B', items: ['e2', 'e3'].map(item) }] });
    const { events } = await run(m, { body: { draft: mixedSix, draftRequest: dbRequest, revise: true, draftsMade: 1 } });
    expect(JSON.stringify(events.find(e => e.t === 'draft'))).not.toContain('the draft you changed had');
    expect(m.calls()).toBe(3); // chat, draft, closing sentence
  });
  it('still flags a dumbbell-removing revision that lost more than the dumbbell exercises', async () => {
    const m = askedWithout({ title: 'x', days: [{ title: 'A', items: ['e0'].map(item) }, { title: 'B', items: ['e2'].map(item) }] });
    const { events } = await run(m, { body: { draft: mixedSix, draftRequest: dbRequest, revise: true, draftsMade: 1 } });
    expect(events.find(e => e.t === 'draft')).toMatchObject({ note: expect.stringContaining('has 2 exercises; the draft you changed had 6') });
  });
  it('a revision with equipment ids in another case or plural still gets no shrink note (the unit test above pins the normalising)', async () => {
    const m = askedWithout({ title: 'x', days: [{ title: 'A', items: ['e0', 'e1'].map(item) }, { title: 'B', items: ['e2', 'e3'].map(item) }] });
    const { events } = await run(m, { body: { draft: mixedSix, draftRequest: { ...dbRequest, equipment: ['Barbells', 'DUMBBELL'] }, revise: true, draftsMade: 1 } });
    expect(JSON.stringify(events.find(e => e.t === 'draft'))).not.toContain('the draft you changed had');
  });
  it('keeps the guard on when a revision adds equipment', async () => {
    const m = fakeModel(draftTool({ goal: 'g', daysPerWeek: 2, equipment: ['barbell', 'dumbbell'], changes: 'swap Exercise 1 for Exercise 6, I have dumbbells now' }), json(lost), json(lost), chat('ok'));
    const { events } = await run(m, { body: { draft: six, draftRequest: { goal: 'muscle', daysPerWeek: 2, minutes: 50, equipment: ['barbell'], avoid: '' }, revise: true, draftsMade: 1 } });
    expect(events.find(e => e.t === 'draft')).toMatchObject({ note: expect.stringContaining('has 3 exercises; the draft you changed had 6') });
  });
});
