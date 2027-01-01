import { afterEach, describe, expect, it, vi } from 'vitest';
import { ask, getStatus } from './assistantClient.js';

// The page's calls to /api/assistant (brief ai-assistant): every failure comes back as a plain reason, never a throw. `fetch` is a stand-in.
vi.stubGlobal('__APP_VERSION__', 'test');
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const stream = (...lines: string[]) => new Response(new ReadableStream({ start(c) { for (const l of lines) c.enqueue(new TextEncoder().encode(l)); c.close(); } }), { status: 200 });
const withFetch = (fn: () => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(fn));
const q = [{ role: 'user' as const, content: 'hi' }];

describe('getStatus', () => {
  it('reads an on assistant', async () => {
    vi.stubGlobal('__APP_VERSION__', 'test');
    withFetch(async () => json({ ok: true, on: true, model: 'm', maxQuestion: 800, maxMessages: 10 }));
    expect(await getStatus()).toEqual({ ok: true, on: true, capped: false, retryAfterSec: null, maxQuestion: 800, maxMessages: 10 });
  });
  it('reads off, a missing key, and a used-up day, with defaults for the limits', async () => {
    withFetch(async () => json({ ok: true, on: false, why: 'off' }));
    expect(await getStatus()).toMatchObject({ ok: true, on: false, why: 'off', maxQuestion: 1000, maxMessages: 20 });
    withFetch(async () => json({ ok: true, on: false, why: 'no-key' }));
    expect(await getStatus()).toMatchObject({ why: 'no-key' });
    withFetch(async () => json({ ok: true, on: true, capped: true, retryAfterSec: 3600 }));
    expect(await getStatus()).toMatchObject({ capped: true, retryAfterSec: 3600 });
  });
  it('is offline when fetch throws, unavailable on a bad answer', async () => {
    withFetch(async () => { throw new TypeError('network'); });
    expect(await getStatus()).toEqual({ ok: false, reason: 'offline' });
    withFetch(async () => json({ ok: false }, 403));
    expect(await getStatus()).toEqual({ ok: false, reason: 'unavailable' });
    withFetch(async () => new Response('not json', { status: 200 }));
    expect(await getStatus()).toEqual({ ok: false, reason: 'unavailable' });
  });
});

describe('ask', () => {
  it('sends the messages and the date, tells each tool as it comes, and returns the answer (lines may split anywhere)', async () => {
    let body: { messages: unknown; today: string } | undefined;
    vi.stubGlobal('fetch', vi.fn(async (_u: unknown, init?: RequestInit) => { body = JSON.parse(String(init?.body)); return stream('{"t":"tool","name":"get_progr', 'am"}\n{"t":"answer","text":"Done","tools":["get_program",3]}\n'); }));
    const heard: string[] = [];
    const r = await ask(q, n => heard.push(n));
    expect(r).toEqual({ ok: true, text: 'Done', tools: ['get_program'] });
    expect(heard).toEqual(['get_program']);
    expect(body?.messages).toEqual(q);
    expect(body?.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('reads a last line with no newline, skips junk lines, and an answer without a tools list', async () => {
    withFetch(async () => stream('junk\n', '{"t":"answer","text":"ok"}'));
    expect(await ask(q, () => {})).toEqual({ ok: true, text: 'ok', tools: [] });
  });
  it('says capped, with when it ends, from the refusal before the stream or from an error line', async () => {
    withFetch(async () => json({ ok: false, why: 'cap', retryAfterSec: 90 }, 503));
    expect(await ask(q, () => {})).toEqual({ ok: false, reason: 'cap', retryAfterSec: 90 });
    withFetch(async () => stream('{"t":"error","why":"cap","retryAfterSec":5}\n'));
    expect(await ask(q, () => {})).toEqual({ ok: false, reason: 'cap', retryAfterSec: 5 });
  });
  it('maps the refusals: too long, off, no key, anything else unavailable', async () => {
    for (const [why, reason] of [['long', 'long'], ['off', 'off'], ['no-key', 'off'], ['x', 'unavailable']] as const) {
      withFetch(async () => json({ ok: false, why }, why === 'long' ? 422 : 503));
      expect(await ask(q, () => {})).toEqual({ ok: false, reason, retryAfterSec: null });
    }
    withFetch(async () => new Response('', { status: 502 }));
    expect(await ask(q, () => {})).toMatchObject({ ok: false, reason: 'unavailable' });
  });
  it('carries "counted" from an upstream error line, and is unavailable when the stream ends with nothing', async () => {
    withFetch(async () => stream('{"t":"error","why":"upstream","counted":true}\n'));
    expect(await ask(q, () => {})).toEqual({ ok: false, reason: 'unavailable', retryAfterSec: null, counted: true });
    withFetch(async () => stream(''));
    expect(await ask(q, () => {})).toEqual({ ok: false, reason: 'unavailable', retryAfterSec: null });
  });
  it('is offline when fetch throws, and unavailable when the person aborts mid-stream', async () => {
    withFetch(async () => { throw new TypeError('network'); });
    expect(await ask(q, () => {})).toEqual({ ok: false, reason: 'offline', retryAfterSec: null });
    const ctrl = new AbortController();
    withFetch(async () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"t":"tool","name":"a"}\n')); ctrl.abort(); c.error(new DOMException('aborted', 'AbortError')); } }), { status: 200 }));
    expect(await ask(q, () => {}, ctrl.signal)).toEqual({ ok: false, reason: 'unavailable', retryAfterSec: null });
    withFetch(async () => new Response(new ReadableStream({ start(c) { c.error(new TypeError('dropped')); } }), { status: 200 }));
    expect(await ask(q, () => {})).toEqual({ ok: false, reason: 'offline', retryAfterSec: null });
  });
});

describe('ask: a meal draft (ADR 196)', () => {
  const meal = { lines: [{ id: 'milk', amount: 1 }, { id: 'banana', amount: 2 }], slot: 'lunch', notSaved: ['kimchi'] };
  it('returns the meal event with the answer, and ignores a meal event that is not the exact shape', async () => {
    withFetch(async () => stream(`{"t":"tool","name":"propose_meal"}\n{"t":"meal","meal":${JSON.stringify(meal)}}\n{"t":"answer","text":"2 foods.","tools":["propose_meal"]}\n`));
    expect(await ask(q, () => {})).toEqual({ ok: true, text: '2 foods.', tools: ['propose_meal'], meal });
    withFetch(async () => stream('{"t":"meal","meal":{"lines":[{"id":"a","amount":"lots"}]}}\n{"t":"answer","text":"ok","tools":[]}\n'));
    expect(await ask(q, () => {})).toEqual({ ok: true, text: 'ok', tools: [] });
  });
  it('keeps the meal when the stream ends without the closing sentence', async () => {
    withFetch(async () => stream(`{"t":"meal","meal":${JSON.stringify(meal)}}\n`));
    expect(await ask(q, () => {})).toEqual({ ok: true, text: 'Here is the meal draft.', tools: ['propose_meal'], meal });
  });
});

describe('ask: a recipe draft (brief recipe-draft, ADR 205)', () => {
  const recipe = { name: 'Bowl', servings: 2, lines: ['1 cup rice', '200 g chicken'], steps: ['Cook.'], extra: 0 };
  it('returns the recipe event with the answer, cleans it again, and ignores one that is not the exact shape', async () => {
    withFetch(async () => stream(`{"t":"tool","name":"propose_recipe"}\n{"t":"recipe","recipe":${JSON.stringify({ ...recipe, name: 'Bowl (500 kcal)' })}}\n{"t":"answer","text":"A bowl.","tools":["propose_recipe"]}\n`));
    expect(await ask(q, () => {})).toEqual({ ok: true, text: 'A bowl.', tools: ['propose_recipe'], recipe });
    withFetch(async () => stream(`{"t":"recipe","recipe":{"name":"x","servings":0,"lines":[]}}\n{"t":"answer","text":"Hi.","tools":[]}\n`));
    expect(await ask(q, () => {})).toEqual({ ok: true, text: 'Hi.', tools: [] });
  });
  it('keeps the card when the stream ends without the closing sentence', async () => {
    withFetch(async () => stream(`{"t":"recipe","recipe":${JSON.stringify(recipe)}}\n`));
    expect(await ask(q, () => {})).toEqual({ ok: true, text: 'Here is the recipe draft.', tools: ['propose_recipe'], recipe });
  });
  it('keeps a second card of the same answer beside the first (brief assistant-recipe-gaps)', async () => {
    const glaze = { ...recipe, name: 'Glaze', cat: 'sauces', links: [{ i: 0, id: 'marinade' }] };
    withFetch(async () => stream(`{"t":"recipe","recipe":${JSON.stringify(recipe)}}\n{"t":"recipe","recipe":${JSON.stringify(glaze)}}\n{"t":"answer","text":"Two drafts.","tools":["propose_recipe"]}\n`));
    expect(await ask(q, () => {})).toEqual({ ok: true, text: 'Two drafts.', tools: ['propose_recipe'], recipe, recipeAlso: glaze });
  });
});
