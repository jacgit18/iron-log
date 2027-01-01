import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearStorage, mem as rawMem, saved } from '../test/browserStubs.js';
import type { Conversation } from '../lib/assistantHistory.js';

const mem = rawMem as Record<string, string>;
const store = vi.hoisted(() => ({ state: {} as any, ops: [] as [string, string][] }));
vi.mock('./useAppStore.js', () => ({ useAppStore: { getState: () => store.state, setState: (p: object) => Object.assign(store.state, p) } }));

const { setTerms } = await import('../sync/termsState.js');
const { adoptDeviceChats, clearHistory, readHistory, writeHistory } = await import('./chatHistory.js');
const chat = (id: string, at: number): Conversation => ({ id, at, title: id, turns: [{ role: 'user', content: id }, { role: 'assistant', content: 'x' }] });
const held = (...c: Conversation[]) => c.map(x => ({ id: x.id, data: x }));
const ids = () => readHistory().items.map(c => c.id);

beforeEach(() => {
  clearStorage(); store.ops = [];
  store.state = { storeMode: 'db', sync: { ready: true, lastPullAt: 1, pausedBecause: null, persisted: true }, chats: [], saveDoc: (p: string) => store.ops.push(['save', p]), removeDoc: (p: string) => store.ops.push(['remove', p]) };
  mem['ironlog:sync/owner'] = JSON.stringify({ userId: 'u1' });
});

describe('history with syncing on', () => {
  it('writes only the conversations that changed, each as its own document, and removes the gone ones', () => {
    store.state.chats = held(chat('a', 2), chat('b', 1));
    expect(writeHistory([chat('c', 3), chat('a', 2)])).toBe(true);
    expect(store.ops).toEqual([['remove', 'chats/b'], ['save', 'chats/c']]);
    expect(ids()).toEqual(['c', 'a']);
  });
  it('clears every conversation', () => {
    store.state.chats = held(chat('a', 2), chat('b', 1));
    clearHistory();
    expect(store.ops.map(o => o[0])).toEqual(['remove', 'remove']);
    expect(ids()).toEqual([]);
  });
  it('shows and writes nothing while this browser holds another account', () => {
    store.state.chats = held(chat('a', 2));
    store.state.sync = { ready: true, pausedBecause: 'account', persisted: true };
    expect(readHistory()).toEqual({ items: [], writable: false });
    expect(writeHistory([chat('b', 3)])).toBe(false);
    expect(store.ops).toEqual([]);
  });
});

describe('chats this device kept before the sync', () => {
  const keep = (owner: string | undefined, ...items: Conversation[]) => { mem['ironlog:assistant-history'] = JSON.stringify({ v: 1, ...(owner ? { owner } : {}), items }); };

  it('are uploaded once, beside the synced ones, and the old key goes', () => {
    store.state.chats = held(chat('s', 5));
    keep('u1', chat('d', 4));
    adoptDeviceChats();
    expect(store.ops).toEqual([['save', 'chats/d']]);
    expect(ids()).toEqual(['s', 'd']);
    expect(saved('assistant-history')).toBeNull();
    adoptDeviceChats();
    expect(store.ops).toHaveLength(1);
  });
  it('wait for the first pull', () => {
    store.state.sync = { ready: true, lastPullAt: null, pausedBecause: null, persisted: true };
    keep('u1', chat('d', 4));
    adoptDeviceChats();
    expect(store.ops).toEqual([]);
    expect(saved('assistant-history')).not.toBeNull();
  });
  it('wait until the privacy policy that describes the upload is accepted', () => {
    setTerms({ accepted: false, stored: { terms: null, privacy: null } });
    keep('u1', chat('d', 4));
    adoptDeviceChats();
    expect(store.ops).toEqual([]);
    setTerms(null);
    adoptDeviceChats();
    expect(store.ops).toEqual([['save', 'chats/d']]);
  });
  it('wait while the browser refuses writes, so a reload loses nothing', () => {
    store.state.sync = { ready: true, lastPullAt: 1, pausedBecause: null, persisted: false };
    keep('u1', chat('d', 4));
    adoptDeviceChats();
    expect(store.ops).toEqual([]);
    expect(mem['ironlog:assistant-history']).toBeDefined();
  });
  it('stay where they are when they belong to another account', () => {
    keep('someone-else', chat('d', 4));
    adoptDeviceChats();
    expect(store.ops).toEqual([]);
    expect(saved('assistant-history')).not.toBeNull();
  });
  it('stay for the next start when the browser would not keep the upload', () => {
    store.state.sync = { ready: true, lastPullAt: 1, pausedBecause: null, persisted: false };
    keep('u1', chat('d', 4));
    adoptDeviceChats();
    expect(saved('assistant-history')).not.toBeNull();
  });
});
