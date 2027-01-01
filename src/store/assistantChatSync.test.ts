// The open chat and the synced History (ADR 210): another device's delete, erase or newer exchanges must not be written over.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearStorage, mem } from '../test/browserStubs.js';
import type { Conversation } from '../lib/assistantHistory.js';

vi.mock('../lib/assistantClient.js', () => ({ getStatus: async () => ({ ok: true, on: true, capped: false, retryAfterSec: null, maxQuestion: 1000, maxMessages: 20 }), ask: async () => ({ ok: true, text: 'Fine.', tools: [] }) }));

const store = vi.hoisted(() => {
  const subs: ((s: any, prev: any) => void)[] = [];
  const api = {
    state: {} as any,
    subs,
    getState: () => api.state,
    setState: (patch: object) => { const prev = api.state; api.state = { ...prev, ...patch }; subs.forEach(f => f(api.state, prev)); },
    subscribe: (f: (s: any, prev: any) => void) => { subs.push(f); return () => {}; },
  };
  return api;
});
vi.mock('./useAppStore.js', () => ({ useAppStore: store }));

const { useAssistantChat } = await import('./assistantChat.js');
const st = () => useAssistantChat.getState();
const saved = (): Conversation[] => store.state.chats.map((c: { data: Conversation }) => c.data);
const fromElsewhere = (items: Conversation[]) => store.setState({ chats: items.map(c => ({ id: c.id, data: c })) });
const longer = (c: Conversation, q: string): Conversation => ({ ...c, at: c.at + 1000, turns: [...c.turns, { role: 'user', content: q }, { role: 'assistant', content: 'From the desktop.' }] });

beforeEach(async () => {
  clearStorage();
  (mem as Record<string, string>)['ironlog:sync/owner'] = JSON.stringify({ userId: 'u1' });
  store.state = { storeMode: 'db', cfg: { ex: {} }, sync: { ready: true, lastPullAt: 1, pausedBecause: null, persisted: true }, chats: [], saveDoc: () => {}, removeDoc: () => {} };
  st().restart();
  st().agree(true);
  await st().loadStatus();
});

describe('the open chat follows its saved copy', () => {
  it('clears when it is deleted or erased elsewhere, and the next question does not bring its words back', async () => {
    await st().send('My knee hurts.');
    expect(saved()).toHaveLength(1);
    fromElsewhere([]);
    expect(st().turns).toEqual([]);
    await st().send('And now?');
    expect(JSON.stringify(saved())).not.toContain('knee');
  });

  it('takes the exchanges another device added, and keeps them', async () => {
    await st().send('First.');
    fromElsewhere([longer(saved()[0]!, 'From the other device.')]);
    expect(st().turns).toHaveLength(4);
    await st().send('Third.');
    expect(saved()).toHaveLength(1);
    expect(saved()[0]!.turns.map(t => t.content)).toContain('From the other device.');
    expect(saved()[0]!.turns).toHaveLength(6);
  });

  it('takes them when the other device’s clock is behind', async () => {
    await st().send('First.');
    const first = saved()[0]!;
    fromElsewhere([{ ...longer(first, 'From a slow clock.'), at: first.at - 60_000 }]);
    await st().send('Third.');
    expect(saved()).toHaveLength(1);
    expect(saved()[0]!.turns.map(t => t.content)).toContain('From a slow clock.');
  });

  it('keeps both when the other device’s exchanges arrive while an answer is on its way', async () => {
    await st().send('First.');
    const first = saved()[0]!;
    const pending = st().send('Mine.');
    fromElsewhere([longer(first, 'Theirs.')]);
    await pending;
    expect(saved()).toHaveLength(2);
    expect(JSON.stringify(saved())).toContain('Theirs.');
    expect(JSON.stringify(saved())).toContain('Mine.');
  });
});

describe('the first upload', () => {
  it('counts the chats the same pull brought, which arrive just after it says it finished', async () => {
    const chat = (id: string, at: number): Conversation => ({ id, at, title: id, turns: [{ role: 'user', content: id }, { role: 'assistant', content: 'x' }] });
    (mem as Record<string, string>)['ironlog:assistant-history'] = JSON.stringify({ v: 1, owner: 'u1', items: Array.from({ length: 30 }, (_, i) => chat(`d${i}`, i + 1)) });
    const sent: string[] = [];
    store.state.saveDoc = (p: string) => sent.push(p);
    store.state.sync = null;
    store.setState({ sync: { ready: true, lastPullAt: 2, pausedBecause: null, persisted: true } });
    store.setState({ chats: Array.from({ length: 30 }, (_, i) => ({ id: `s${i}`, data: chat(`s${i}`, 1000 + i) })) });
    await Promise.resolve();
    expect(saved()).toHaveLength(30);
    expect(sent).toEqual([]);
  });
});
