// Synced assistant chats (brief assistant-history-sync, ADR 210) against a real database: the list is allowed, a deleted chat keeps no words,
// no old copies are kept, erase removes them, and another account never sees them.
import type { Kysely } from 'kysely';
import { sql } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CHAT_FIT_BYTES } from '../../src/shared/assistantChatRow.ts';
import type { DB } from '../db/types.ts';
import { makeSend, startCommandApp } from '../test/commandApp.ts';

let db: Kysely<DB>;
let stop: () => Promise<void>;
let base: string;

beforeAll(async () => {
  ({ db, base, stop } = await startCommandApp());
}, 120_000);
afterAll(async () => {
  await stop?.();
});
beforeEach(async () => {
  await db.deleteFrom('users').execute();
});

const send = makeSend(() => base);
const chat = (id: string, content = 'My knee hurts at 180 lb.') => ({ id, at: 1, title: content.slice(0, 60), turns: [{ role: 'user', content }, { role: 'assistant', content: 'Noted.', recipe: { event: { anything: 'a later card field is kept as sent' } } }] });
const save = (item: unknown, baseVersion: number | null = null, user = 'owner') =>
  send('commands/save-list-item', { clientId: `s-${Math.random()}`, baseVersion, input: { list: 'assistant_chat', item, position: 0 } }, user);
const remove = (id: string, baseVersion: number) => send('commands/delete-list-item', { clientId: `d-${Math.random()}`, baseVersion, input: { list: 'assistant_chat', id } });
const rows = () => db.selectFrom('list_items').selectAll().execute();
const history = async () => (await sql<{ n: string }>`select count(*) as n from row_history`.execute(db)).rows[0]!.n;
const pull = async (user = 'owner') => (await (await fetch(`${base}/api/sync?since=0`, { headers: { 'x-dev-user': user } })).json()) as any;

describe('assistant chats', () => {
  it('stores a conversation as sent and keeps no old copy of it when it changes', async () => {
    expect((await save(chat('a'))).status).toBe(201);
    expect((await save(chat('a', 'edited'), 1)).status).toBe(200);
    expect((await rows())[0]!.data).toEqual(chat('a', 'edited'));
    expect(await history()).toBe('0');
  });

  it('a delete leaves the id and no words, and the chat can be saved again (Undo)', async () => {
    await save(chat('a'));
    const gone = await remove('a', 1);
    expect(gone.status).toBe(200);
    expect(gone.body.rows[0].data).toEqual({ id: 'a' });
    expect((await rows())[0]!.data).toEqual({ id: 'a' });
    expect(await history()).toBe('0');
    expect((await save(chat('a'))).status).toBe(200);
    expect((await rows())[0]!.deleted_at).toBeNull();
    expect((await rows())[0]!.data).toEqual(chat('a'));
  });

  it('takes the largest conversation the app sends, and refuses a larger one', async () => {
    const big = chat('big', 'é'.repeat(Math.floor((CHAT_FIT_BYTES - 1000) / 2)));
    expect((await save(big)).status).toBe(201);
    expect((await save(chat('huge', 'x'.repeat(91_000)))).status).toBe(422);
  });

  it('keeps none of the words of a refused save', async () => {
    await save(chat('a'));
    await save(chat('a', 'My knee again.'), 1);
    expect((await save(chat('a', 'A stale copy about my knee.'), 1)).status).toBe(409);
    await send('commands/save-list-item', { input: { list: 'assistant_chat', item: chat('b'), position: 0 } }); // no envelope
    const kept = JSON.stringify((await db.selectFrom('refused_writes').selectAll().execute()).map(r => r.payload));
    expect(kept).toContain('assistant_chat');
    expect(kept).not.toContain('knee');
  });

  it('stores half an emoji repaired instead of failing on it', async () => {
    expect((await save(chat('a', 'half \ud83d'))).status).toBe(201);
    expect(((await rows())[0]!.data as { turns: { content: string }[] }).turns[0]!.content).toBe('half \ufffd');
  });

  it('leaves no words in any table after a save, an edit and a delete', async () => {
    await save(chat('a', 'zebrafish knee'));
    await save(chat('a', 'zebrafish elbow'), 1);
    expect((await remove('a', 2)).status).toBe(200);
    const tables = (await sql<{ table_name: string }>`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`.execute(db)).rows;
    expect(tables.length).toBeGreaterThan(10);
    for (const { table_name } of tables) {
      const hit = await sql<{ n: string }>`select count(*) as n from ${sql.table(table_name)} t where t::text like '%zebrafish%'`.execute(db);
      expect({ table_name, n: hit.rows[0]!.n }).toEqual({ table_name, n: '0' });
    }
  });

  it('does not count deleted chats towards the cap', async () => {
    for (let i = 0; i < 60; i++) { await save(chat(`old${i}`)); await remove(`old${i}`, 1); }
    expect((await save(chat('new'))).status).toBe(201);
  }, 120_000);

  it('is gone after Erase everything, and another account never sees it', async () => {
    await save(chat('a'));
    await save(chat('b'), null, 'other');
    expect((await pull()).rows.map((r: any) => r.client_id)).toEqual(['a']);
    expect((await send('account/erase-data', { confirm: 'ERASE' })).status).toBe(200);
    expect((await rows()).map(r => r.client_id)).toEqual(['b']);
  });
});
