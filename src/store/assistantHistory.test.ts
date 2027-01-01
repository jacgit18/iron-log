import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearStorage, mem as rawMem, saved } from '../test/browserStubs.js';

const mem = rawMem as Record<string, string>;

let reply: unknown = { ok: true, text: 'Fine.', tools: ['get_program'] };
let gate: Promise<void> | null = null;
const ok = { ok: true as const, on: true, capped: false, retryAfterSec: null, maxQuestion: 1000, maxMessages: 20 };
vi.mock('../lib/assistantClient.js', () => ({
  getStatus: async () => ok,
  ask: async () => { if (gate) await gate; return reply; },
}));
vi.mock('./useAppStore.js', () => ({ useAppStore: { getState: () => ({ cfg: { ex: {} } }) } }));

const { useAssistantChat, readHistory, writeHistory, clearHistory } = await import('./assistantChat.js');
const st = () => useAssistantChat.getState();
const draftReply = { ok: true, text: 'Here.', tools: ['draft_program'], draft: { draft: { title: 'P', days: [{ title: 'D', items: [{ ex: 'bench', sets: 3, reps: 5, phase: 'strength' }] }] }, left: { unknown: 0, repeats: 0, invalid: 0, extraNew: 0, emptyDays: 0, extraDays: 0, missingDays: 0 }, note: '' } };

beforeEach(async () => { clearStorage(); gate = null; reply = { ok: true, text: 'Fine.', tools: ['get_program'] }; st().restart(); useAssistantChat.setState({ text: '' }); await st().loadStatus(); st().agree(true); });

describe('saving the conversation on this device', () => {
  it('saves after each answer, as one record that is updated', async () => {
    await st().send('one');
    expect(readHistory().items).toHaveLength(1);
    await st().send('two');
    const items = readHistory().items;
    expect(items).toHaveLength(1);
    expect(items[0]!.turns.map(t => t.content)).toEqual(['one', 'Fine.', 'two', 'Fine.']);
    expect(items[0]!.title).toBe('one');
  });
  it('saves nothing for a failed send or before a first answer', async () => {
    reply = { ok: false, reason: 'unavailable', retryAfterSec: null };
    await st().send('x');
    expect(saved('assistant-history')).toBeNull();
  });
  it('New conversation starts a new record; the old one stays', async () => {
    await st().send('one');
    st().restart();
    await st().send('two');
    expect(readHistory().items.map(i => i.title).sort()).toEqual(['one', 'two']);
  });
  it('saves again when a card is saved or discarded', async () => {
    reply = draftReply;
    await st().send('draft');
    st().saveDraft(1, { id: 'p1', name: 'P', added: 0 }, []);
    expect(readHistory().items[0]!.turns[1]!.draft!.saved).toEqual({ id: 'p1', name: 'P', added: 0 });
    await st().send('again');
    st().discardDraft(3);
    expect(readHistory().items[0]!.turns[3]!.draft!.gone).toBe(true);
  });
  it('keeps the conversation under the signed-in account', async () => {
    mem['ironlog:sync/owner'] = JSON.stringify({ userId: 'u1' });
    await st().send('one');
    expect(saved('assistant-history').owner).toBe('u1');
    mem['ironlog:sync/owner'] = JSON.stringify({ userId: 'u2' });
    expect(readHistory().items).toEqual([]);
  });
  it('clearing removes it', async () => {
    await st().send('one');
    clearHistory();
    expect(readHistory().items).toEqual([]);
  });
  it('chatting still works when the browser refuses the write', async () => {
    const ls = (globalThis as unknown as { localStorage: { setItem: (k: string, v: string) => void } }).localStorage;
    const spy = vi.spyOn(ls, 'setItem').mockImplementation(() => { throw new Error('full'); });
    await st().send('one');
    spy.mockRestore();
    expect(st().turns).toHaveLength(2);
    expect(st().keepFailed).toBe(true);
  });
  it('never writes over a version it does not know', async () => {
    mem['ironlog:assistant-history'] = JSON.stringify({ v: 9, items: [] });
    await st().send('one');
    expect(saved('assistant-history').v).toBe(9);
    expect(writeHistory([])).toBe(false);
  });
});

describe('opening a past conversation', () => {
  it('replaces the live one, counts drafts again, and keeps going', async () => {
    reply = draftReply;
    await st().send('draft');
    const past = readHistory().items[0]!;
    st().restart();
    reply = { ok: true, text: 'Fine.', tools: [] };
    await st().send('other');
    expect(st().openConversation(past)).toBe(true);
    expect(st().turns.map(t => t.content)).toEqual(['draft', 'Here.']);
    expect(st().draftsMade).toBe(1);
    await st().send('more');
    expect(readHistory().items.find(i => i.id === past.id)!.turns).toHaveLength(4);
    expect(readHistory().items).toHaveLength(2);
  });
  it('is refused while an answer is on its way', async () => {
    await st().send('one');
    const past = readHistory().items[0]!;
    let open!: () => void; gate = new Promise(r => { open = r; });
    const p = st().send('slow');
    expect(st().openConversation(past)).toBe(false);
    expect(st().pending).toBe('slow');
    open(); await p;
  });
});
