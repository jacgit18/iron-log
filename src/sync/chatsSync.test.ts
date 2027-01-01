import { describe, expect, it } from 'vitest';
import { CHAT_FIT_BYTES, CHAT_MAX_BYTES, chatBytes, validChatRow } from '../shared/assistantChatRow.js';
import { fitForSync, mergeById, cleanConversation, HISTORY_MAX_ITEMS, type Conversation } from '../lib/assistantHistory.js';
import { desiredRows, documentFor, parsePath, pathsOf, type PathKind } from './documents.js';
import { planCommands, planDelete } from './plan.js';
import { createApiDb } from './apiDb.js';
import { ownChanges } from './ownChanges.js';
import { fakeServer, memoryStorage, mirrorOf } from './testing.js';
import type { Mirror } from './types.js';

const chat = (id: string, at: number, text = 'Fine.'): Conversation => ({ id, at, title: id, turns: [{ role: 'user', content: id }, { role: 'assistant', content: text }] });
const kind = (id: string) => parsePath(`chats/${id}`) as PathKind;
const mirrorWith = (...chats: Conversation[]) => mirrorOf(chats.flatMap(c => desiredRows(kind(c.id), c, new Map()))) as unknown as Mirror;

describe('chats/<id>', () => {
  it('is one row of the assistant_chat list, at position 0', () => {
    const [row] = desiredRows(kind('a'), chat('a', 1), new Map());
    expect(row).toMatchObject({ table: 'list_items', list: 'assistant_chat', key: 'assistant_chat/a', position: 0 });
    const m = mirrorWith(chat('a', 1));
    expect(documentFor(kind('a'), m)).toEqual(chat('a', 1));
    expect(pathsOf([...m.values()][0]!)).toEqual(['chats/a']);
  });
  it('saves and deletes only its own row, so a device that never saw another chat cannot remove it', () => {
    const m = mirrorWith(chat('a', 1), chat('b', 2));
    expect(planCommands(kind('c'), chat('c', 3), m).map(c => [c.name, c.rowKey])).toEqual([['save-list-item', 'assistant_chat/c']]);
    expect(planDelete(kind('a'), m).map(c => [c.name, c.rowKey])).toEqual([['delete-list-item', 'assistant_chat/a']]);
    expect(planCommands(kind('b'), chat('b', 2), m)).toEqual([]);
  });
  it('does not store a conversation under another id', () => {
    expect(desiredRows(kind('a'), chat('b', 1), new Map())).toEqual([]);
  });
});

describe('the size of a synced chat', () => {
  const draft = (frozen: boolean) => ({ event: { draft: { title: 'P', days: [{ title: 'D', items: [{ ex: 'bench', sets: 3, reps: 5, phase: 'strength' }] }] }, left: { unknown: 0, repeats: 0, invalid: 0, extraNew: 0, emptyDays: 0, extraDays: 0, missingDays: 0 }, note: 'n'.repeat(3000) }, names: { bench: 'Bench' }, ...(frozen ? { frozen: [{ title: 'D', rows: Array.from({ length: 200 }, (_, i) => ({ id: `r${i}`, name: 'x'.repeat(100), rx: '3 x 5', detail: '', finalId: 'bench', source: 'library', lastLb: null, suggestedLb: null })) }] } : {}) });
  const huge: Conversation = { id: 'h', at: 5, title: 'q', turns: Array.from({ length: 20 }, (_, i) => (i % 2 ? { role: 'assistant' as const, content: 'é'.repeat(6000), draft: draft(true) as never } : { role: 'user' as const, content: `question ${i} ${'y'.repeat(1000)}` })) };

  it('is cut to fit, stays clean, ends the same after a second pass, and the server takes it', () => {
    const fit = fitForSync(huge);
    expect(chatBytes(fit)).toBeLessThanOrEqual(CHAT_FIT_BYTES);
    expect(validChatRow(fit)).toBe(fit);
    expect(fit.turns[0]!.role).toBe('user');
    expect(fit.turns.at(-1)!.role).toBe('assistant');
    expect(cleanConversation(JSON.parse(JSON.stringify(fit)))).toEqual(fit);
    expect(fitForSync(fit)).toEqual(fit);
  });
  it('drops the saved rows of a card before any card or text', () => {
    const one: Conversation = { id: 'o', at: 1, title: 'q', turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', draft: draft(true) as never }] };
    const fit = fitForSync(one, 10_000);
    expect(fit.turns[1]!.draft).toBeDefined();
    expect(fit.turns[1]!.draft!.frozen).toBeUndefined();
  });
  it('leaves a small one as it is', () => {
    expect(fitForSync(chat('a', 1))).toEqual(chat('a', 1));
  });
  it('never holds half an emoji: a title cut through one, and a stray half in a card, are repaired', () => {
    const q = `${'a'.repeat(58)}\u{1F4AA} and more`;
    const c: Conversation = { id: 'e', at: 1, title: 'x', turns: [{ role: 'user', content: q }, { role: 'assistant', content: 'half \ud83d' }] };
    const fit = fitForSync(cleanConversation(c)!);
    expect(validChatRow(fit)).toBe(fit);
    expect(fit.title).toBe(`${'a'.repeat(58)}…`);
    expect(fit.turns[1]!.content).toBe('half \ufffd');
    expect(validChatRow(chat('a', 1, 'half \ud83d'))).toBeNull();
    expect(validChatRow(chat('a', 1, 'whole \u{1F4AA}'))).not.toBeNull();
  });
  it('is refused by the server past its limit, with a NUL, or with no usable turn', () => {
    expect(validChatRow(chat('a', 1, 'z'.repeat(CHAT_MAX_BYTES)))).toBeNull();
    expect(validChatRow(chat('a', 1, 'a\u0000b'))).toBeNull();
    expect(validChatRow(chat('a', 1, 'the text \\u0000 typed out'))).not.toBeNull();
    expect(validChatRow({ id: 'a', at: 1, title: 't', turns: [] })).toBeNull();
    expect(validChatRow({ id: 'a', at: 1, title: 't', turns: [{ role: 'system', content: 'x' }] })).toBeNull();
    expect(fitForSync(chat('a', 1, 'a\u0000b')).turns[1]!.content).toBe('a\ufffdb');
  });
});

describe('the first sync of a device that already had chats', () => {
  it('joins both by id, the newer copy winning, and keeps the latest 30', () => {
    const synced = Array.from({ length: 25 }, (_, i) => chat(`s${i}`, 100 + i));
    const device = [chat('s0', 500, 'newer here'), chat('s1', 1, 'older here'), ...Array.from({ length: 10 }, (_, i) => chat(`d${i}`, 200 + i))];
    const out = mergeById(synced, device);
    expect(out).toHaveLength(HISTORY_MAX_ITEMS);
    expect(out[0]).toEqual(chat('s0', 500, 'newer here'));
    expect(out.find(c => c.id === 's1')?.turns[1]!.content ?? 'gone').not.toBe('older here');
    expect(out.filter(c => c.id.startsWith('d'))).toHaveLength(10);
  });
});

describe('two devices on one account', () => {
  const settle = (ms = 30) => new Promise(r => setTimeout(r, ms));
  function devices() {
    const server = fakeServer();
    const make = () => createApiDb({ transport: server.transport, storage: memoryStorage(), pollMs: 0 });
    return { server, phone: make(), desktop: make() };
  }
  const idsOn = async (db: ReturnType<typeof createApiDb>) => (await db.collection('chats').get()).docs.map(d => d.id);

  it('see each other’s chats, and a delete on one removes it on the other', async () => {
    const { phone, desktop } = devices();
    phone.start(); desktop.start(); await settle();
    await phone.doc('chats/a').set(chat('a', 1));
    await desktop.doc('chats/b').set(chat('b', 2)); // before it has pulled "a": saving its own must not remove the other
    await phone.syncNow(); await desktop.syncNow(); await settle();
    expect(await idsOn(phone)).toEqual(['a', 'b']);
    expect(await idsOn(desktop)).toEqual(['a', 'b']);
    await desktop.doc('chats/a').delete();
    await phone.syncNow(); await settle();
    expect(await idsOn(phone)).toEqual(['b']);
    expect((await phone.doc('chats/b').get()).data()).toEqual(chat('b', 2));
  });

  // The sync's usual rule, pinned: a chat made offline on a device that sends before it hears of the erase is new data in the erased account.
  it('keep a new chat that is sent before the erase is heard of', async () => {
    const { server, desktop } = devices();
    desktop.start(); await settle();
    server.erase();
    await desktop.doc('chats/c').set(chat('c', 3));
    await desktop.syncNow(); await settle();
    expect(await idsOn(desktop)).toEqual(['c']);
  });

  it('tell the app of an erase only when this device already held a copy of the account', async () => {
    const server = fakeServer();
    const heard: string[] = [];
    server.erase(); // an erase long ago
    const make = (name: string) => createApiDb({ transport: server.transport, storage: memoryStorage(), pollMs: 0, onErased: () => heard.push(name) });
    const desktop = make('desktop');
    desktop.start(); await settle();
    expect(heard).toEqual([]);
    server.erase();
    await desktop.syncNow(); await settle();
    expect(heard).toEqual(['desktop']);
  });

  it('lose the chats on an erase from either of them, and nothing of a chat is held back to be sent again', async () => {
    const { server, phone, desktop } = devices();
    phone.start(); desktop.start(); await settle();
    await phone.doc('chats/a').set(chat('a', 1));
    await desktop.syncNow(); await settle();
    server.erase();
    await desktop.syncNow(); await settle();
    expect(await idsOn(desktop)).toEqual([]);
    expect(ownChanges(kind('c'), chat('c', 3), new Map())).toBeNull();
  });
});
