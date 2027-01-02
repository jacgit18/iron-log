import { describe, expect, it, vi } from 'vitest';
import { answerQuestion, cleanMessages, pickToday, MAX_HISTORY_CHARS, RESERVE_USD, spendCap, type Event } from './assistant.ts';
import { cfgFrom, type AssistantData } from '../src/shared/assistantFacts.ts';

// The review fixes of PR 1128 (brief ai-assistant): the person's own date, a hold against parallel questions, a cut-off call still counted, a spend map that is pruned, a bounded history.
const DAY = 24 * 60 * 60_000;
const data = (today: string): AssistantData => ({ cfg: cfgFrom({}), programs: {}, today, logs: {} });
const reply = (t: string) => new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: t }], usage: { input_tokens: 1000, output_tokens: 200 } }), { status: 200 });
const settings = (ask: typeof fetch, now = () => 0) => ({ key: 'k', model: 'claude-sonnet-5-5', userDailyUsd: 1, dailyUsd: 5, ask, now });
const q = [{ role: 'user' as const, content: 'hi' }];

describe('the person\'s own date', () => {
  const noon = Date.parse('2026-12-20T12:00:00Z');
  it('takes the browser\'s date when it is real and within a day of the server\'s', () => {
    expect(pickToday('2026-12-19', noon)).toBe('2026-12-19'); // a US evening is already the 21st in UTC: the person is a day behind
    expect(pickToday('2026-12-21', noon)).toBe('2026-12-21');
  });
  it('falls back to the server\'s date for anything else', () => {
    for (const bad of [undefined, 5, '', 'yesterday', '2026-02-30', '2026-12-25', '2026-12-17', '2026-12-20T00:00']) expect(pickToday(bad, noon)).toBe('2026-12-20');
  });
  it('tells the model that date, so "this week" is the person\'s', async () => {
    const sent: string[] = [];
    const ask = vi.fn(async (_u: unknown, init?: RequestInit) => { sent.push(JSON.stringify((JSON.parse(String(init?.body)) as { system: unknown }).system)); return reply('ok'); }) as unknown as typeof fetch;
    await answerQuestion(settings(ask, () => noon + 11 * 3_600_000), spendCap(), async t => data(t), 'u1', q, () => {}, new AbortController().signal, '2026-12-20');
    expect(sent[0]).toContain('Today is 2026-12-20.'); // the server's clock says the 21st in UTC
  });
});

describe('the cap holds against questions sent at once', () => {
  it('holds a reserve while a question runs and gives it back when the answer is counted', async () => {
    const cap = spendCap();
    let during = 0;
    const ask = (async () => { during = cap.left('assistant:u1', 1); return reply('ok'); }) as unknown as typeof fetch;
    await answerQuestion(settings(ask), cap, async t => data(t), 'u1', q, () => {}, new AbortController().signal);
    expect(during).toBeCloseTo(1 - RESERVE_USD, 6);
    expect(cap.left('assistant:u1', 1)).toBeCloseTo(1 - 0.004, 6); // 1000 in, 200 out at Sonnet prices: just the real cost
  });
  it('counts a call that was cut off with no reply, and says the question may have been counted', async () => {
    const cap = spendCap();
    const ctrl = new AbortController();
    const events: Event[] = [];
    const ask = (async () => { ctrl.abort(); throw new DOMException('aborted', 'AbortError'); }) as unknown as typeof fetch;
    await answerQuestion(settings(ask), cap, async t => data(t), 'u1', q, e => events.push(e), ctrl.signal);
    expect(cap.left('assistant:u1', 1)).toBeCloseTo(1 - RESERVE_USD, 6);
    expect(events[0]).toMatchObject({ t: 'error', why: 'upstream', counted: true });
  });
  it('gives the hold back, and says not counted, when the call failed with nothing paid for', async () => {
    const cap = spendCap();
    const events: Event[] = [];
    const ask = (async () => new Response('{}', { status: 500 })) as unknown as typeof fetch;
    await answerQuestion(settings(ask), cap, async t => data(t), 'u1', q, e => events.push(e), new AbortController().signal);
    expect(cap.left('assistant:u1', 1)).toBe(1);
    expect(events[0]).toMatchObject({ t: 'error', why: 'upstream', counted: false });
  });
});

describe('the spend map and the history', () => {
  it('drops expired days once it grows, so it does not keep every person ever seen', () => {
    let t = 0;
    const cap = spendCap(() => t);
    for (let i = 0; i < 600; i++) cap.add(`k${i}`, 0.01);
    t = 2 * DAY;
    cap.add('fresh', 0.01); // the sweep runs here
    expect(cap.left('k1', 1)).toBe(1);
    expect(cap.left('fresh', 1)).toBeCloseTo(0.99, 6);
  });
  it('never lets a refund push a total below zero', () => {
    const cap = spendCap();
    cap.add('x', 0.02); cap.add('x', -0.05);
    expect(cap.left('x', 1)).toBe(1);
  });
  it('refuses a history that is too large in all, though each message is allowed', () => {
    const turn = (i: number) => ({ role: i % 2 === 0 ? 'user' : 'assistant', content: 'x'.repeat(i % 2 === 0 ? 900 : 7000) });
    const big = Array.from({ length: 11 }, (_, i) => turn(i)); // 6 x 900 + 5 x 7000 = 40,400
    expect(big.reduce((n, m) => n + m.content.length, 0)).toBeGreaterThan(MAX_HISTORY_CHARS);
    expect(cleanMessages(big)).toEqual({ tooLong: true });
    expect(cleanMessages(big.slice(0, 7))).not.toBeNull();
  });
});
