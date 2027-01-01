import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { sql, type Kysely } from 'kysely';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.ts';
import { inUserTransaction } from './auth.ts';
import { createDb } from './db/connection.ts';
import type { DB } from './db/types.ts';
import type { IngredientDeps } from './ingredients.ts';
import type { ScanDeps } from './scan.ts';
import { startTestDatabase } from './test/postgres.ts';
import { dbUseCaps, memoryUseCaps, type Feature } from './useCaps.ts';

// The saved daily caps (brief saved-day-caps, ADR 209), on a real database, with the app connected as the restricted role it runs as.
let owner: Kysely<DB>;
let app: Kysely<DB>;
let stop: () => Promise<void>;
const servers: Server[] = [];
beforeAll(async () => {
  let appUrl: string;
  ({ db: owner, stop, appUrl } = await startTestDatabase());
  app = createDb(appUrl);
}, 120_000);
afterAll(async () => {
  await app?.destroy();
  await stop?.();
});
beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await owner.deleteFrom('users').execute(); // cascades to the person rows
  await owner.deleteFrom('use_totals').execute();
});
afterEach(async () => {
  vi.restoreAllMocks();
  for (const s of servers.splice(0)) await new Promise<void>(done => s.close(() => done()));
});

const jpeg = '/9j/' + 'A'.repeat(200);
/** One stand-in for the model and USDA. Every scan reply reads as unreadable, which still counts; a fill gets one skipped line. */
const vendor = (term = '') => vi.fn(async () => new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: `{"lines":[{"term":"${term}","grams":null,"gramsFrom":"guess","skip":true}]}` }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200 })) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

type Limits = { person: number; server: number };
const PAID: { feature: Feature; path: string; deps: (l: Limits) => { scan?: ScanDeps; ingredients?: IngredientDeps }; body: (n: number) => unknown }[] = [
  { feature: 'label', path: 'scan/label', deps: l => ({ scan: { userDailyMax: l.person, dailyMax: l.server } }), body: () => ({ image: jpeg }) },
  { feature: 'receipt', path: 'scan/receipt', deps: l => ({ scan: { receiptUserDailyMax: l.person, receiptDailyMax: l.server } }), body: () => ({ image: jpeg, items: [] }) },
  { feature: 'supp', path: 'scan/supplement', deps: l => ({ scan: { supplementUserDailyMax: l.person, supplementDailyMax: l.server } }), body: () => ({ image: jpeg }) },
  // A new line each time, so the cache never answers for it.
  { feature: 'ingredients', path: 'ingredients/resolve', deps: l => ({ ingredients: { userDailyMax: l.person, dailyMax: l.server } }), body: n => ({ lines: [`water number ${n}`] }) },
];

let asked = 0;
/** A fresh app on the shared database: what a restart, a deploy or a second instance is to the caps. */
async function start(feature: (typeof PAID)[number], limits: Limits, ask = vendor()) {
  const deps = feature.deps(limits);
  const server = createApp({ db: app, scan: { key: 'k', fetch: ask, ...deps.scan }, ingredients: { key: 'k', usdaKey: 'u', fetch: ask, ...deps.ingredients } }).listen(0);
  servers.push(server);
  await new Promise(done => server.once('listening', done));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const headers = (who: string) => ({ 'x-client-version': 'test-1', 'x-dev-user': who, 'content-type': 'application/json' });
  const use = async (who: string) => {
    const res = await fetch(`${base}/${feature.path}`, { method: 'POST', headers: headers(who), body: JSON.stringify(feature.body(++asked)) });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
  const account = async (who: string, path: 'erase-data' | 'delete', confirm: string) => (await fetch(`${base}/account/${path}`, { method: 'POST', headers: headers(who), body: JSON.stringify({ confirm }) })).status;
  return { use, account };
}

const idOf = async (who: string) => String((await owner.selectFrom('users').select('id').where('auth_user_id', '=', `dev:${who}`).executeTakeFirstOrThrow()).id);
const newUser = async (name: string) => String((await owner.insertInto('users').values({ auth_user_id: name }).returning('id').executeTakeFirstOrThrow()).id);
const personUses = async (id: string, feature: Feature) => (await owner.selectFrom('use_counts').select('uses').where('user_id', '=', id).where('feature', '=', feature).executeTakeFirst())?.uses ?? 0;
const serverUses = async (feature: Feature) => (await owner.selectFrom('use_totals').select('uses').where('feature', '=', feature).executeTakeFirst())?.uses ?? 0;
const endAll = async () => {
  const dayAgo = sql<Date>`now() - interval '25 hours'`;
  await owner.updateTable('use_counts').set({ started_at: dayAgo }).execute();
  await owner.updateTable('use_totals').set({ started_at: dayAgo }).execute();
};

describe.each(PAID)('the $feature cap', paid => {
  it("keeps a person's used cap for a new instance, and refuses before any model call", async () => {
    const limits = { person: 1, server: 10 };
    expect((await (await start(paid, limits)).use('ana')).status).toBe(200);
    expect(await personUses(await idOf('ana'), paid.feature)).toBe(1);

    const ask = vendor();
    const again = await start(paid, limits, ask);
    const r = await again.use('ana');
    expect(r.status).toBe(503);
    expect(r.body).toMatchObject({ why: 'cap' });
    expect(ask).not.toHaveBeenCalled();
    expect((await again.use('ben')).status).toBe(200); // another account has its own count
  });

  it("keeps the server's cap for everyone on a new instance, without using up the refused person's own", async () => {
    const limits = { person: 5, server: 1 };
    expect((await (await start(paid, limits)).use('ana')).status).toBe(200);
    const ask = vendor();
    const r = await (await start(paid, limits, ask)).use('ben');
    expect(r.body).toMatchObject({ why: 'cap' });
    expect(ask).not.toHaveBeenCalled();
    expect(await personUses(await idOf('ben'), paid.feature)).toBe(0);
    expect(await serverUses(paid.feature)).toBe(1);
  });

  it('opens again once the 24 hours have ended, as a new window', async () => {
    const s = await start(paid, { person: 1, server: 1 });
    expect((await s.use('ana')).status).toBe(200);
    expect((await s.use('ana')).status).toBe(503);
    await endAll();
    expect((await s.use('ana')).status).toBe(200);
    expect(await serverUses(paid.feature)).toBe(1);
  });

  // Six requests at once over two instances. Only an admitted request reaches the model, so the calls are what the cap let through.
  const race = async (who: string[], limits: Limits) => {
    const ask = vendor();
    const instances = [await start(paid, limits, ask), await start(paid, limits, ask)];
    const done = await Promise.all(who.map((w, i) => instances[i % 2]!.use(w)));
    return { calls: ask.mock.calls.length, ok: done.filter(r => r.status === 200).length, capped: done.filter(r => r.body.why === 'cap').length };
  };

  it('one person at once: exactly the cap gets through', async () => {
    expect(await race(Array.from({ length: 6 }, () => 'ana'), { person: 2, server: 10 })).toEqual({ calls: 2, ok: 2, capped: 4 });
    expect(await serverUses(paid.feature)).toBe(2);
  });

  it('different people at once: exactly the server cap gets through', async () => {
    expect(await race(['ana', 'ben', 'cat', 'dee', 'eve', 'fay'], { person: 5, server: 2 })).toEqual({ calls: 2, ok: 2, capped: 4 });
    expect(await serverUses(paid.feature)).toBe(2);
  });

  it('erase keeps the count, deleting removes it, and neither lowers the server total', async () => {
    const s = await start(paid, { person: 5, server: 10 });
    await s.use('ana');
    await s.use('ben');
    const [ana, ben] = [await idOf('ana'), await idOf('ben')];
    expect(await s.account('ana', 'erase-data', 'ERASE')).toBe(200);
    expect(await personUses(ana, paid.feature)).toBe(1);
    expect(await s.account('ben', 'delete', 'DELETE')).toBe(200);
    expect(await personUses(ben, paid.feature)).toBe(0);
    expect(await serverUses(paid.feature)).toBe(2);
  });

  it('asks no model when the counts cannot be read', async () => {
    await sql`revoke execute on function use_cap_take(text, integer, integer) from ironlog_app`.execute(owner);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const ask = vendor();
      const r = await (await start(paid, { person: 5, server: 10 }, ask)).use('ana');
      expect(r.status).toBe(503);
      expect(r.body).toMatchObject({ ok: false, why: 'upstream' });
      expect(ask).not.toHaveBeenCalled();
    } finally {
      await sql`grant execute on function use_cap_take(text, integer, integer) to ironlog_app`.execute(owner);
    }
  });
});

describe('a fill answered from the cache', () => {
  it('is still answered when the counts cannot be read, without a number', async () => {
    const fill = PAID.find(p => p.feature === 'ingredients')!;
    // A term that shares a word with the line is cached (ingredients.ts), so the second ask needs no fill.
    const again = () => start({ ...fill, body: () => ({ lines: ['water to cover'] }) }, { person: 5, server: 10 }, vendor('water'));
    expect((await (await again()).use('ana')).body).toMatchObject({ ok: true, left: 4 });
    await sql`revoke execute on function use_cap_state(text, integer, integer) from ironlog_app`.execute(owner);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const r = await (await again()).use('ana');
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ ok: true, left: null });
    } finally {
      await sql`grant execute on function use_cap_state(text, integer, integer) to ironlog_app`.execute(owner);
    }
  });
});

describe('the saved counts', () => {
  const caps = (userId: string, over: Partial<{ feature: Feature; person: number | null; server: number }> = {}) => ({ feature: 'label' as Feature, userId, person: 2 as number | null, server: 3, ...over });

  // Without luck: one account's count is left uncommitted, and the next account's must wait for it and then see it.
  it('a second take waits for the first to be saved', async () => {
    const [a, b] = [await newUser('a'), await newUser('b')];
    let second: ReturnType<ReturnType<typeof dbUseCaps>['take']> | undefined;
    let settled = false;
    await inUserTransaction(app, a, async trx => {
      await sql`select use_cap_take('label', 2, 1)`.execute(trx);
      second = dbUseCaps(app).take(caps(b, { server: 1 })).finally(() => { settled = true; });
      await new Promise(done => setTimeout(done, 300));
      expect(settled).toBe(false);
    });
    expect(await second!).toMatchObject({ ok: false, scope: 'server' });
  });

  it('answers the same as the in-memory counts, refusal by refusal', async () => {
    const [a, b] = [await newUser('a'), await newUser('b')];
    for (const store of [dbUseCaps(app), memoryUseCaps()]) {
      await owner.deleteFrom('use_counts').execute();
      await owner.deleteFrom('use_totals').execute();
      expect(await store.left(caps(a))).toBe(2);
      expect(await store.take(caps(a))).toEqual({ ok: true, left: 1 });
      expect(await store.take(caps(a))).toEqual({ ok: true, left: 0 });
      expect(await store.take(caps(a))).toMatchObject({ ok: false, scope: 'person' });
      expect(await store.take(caps(b))).toEqual({ ok: true, left: 0 }); // the server's last one
      const both = await store.take(caps(a));
      expect(both).toMatchObject({ ok: false, scope: 'server' });
      expect((both as { retryAfterSec: number }).retryAfterSec).toBeGreaterThan(86_000);
      expect(await store.take(caps(a, { person: null, server: 4 }))).toEqual({ ok: true, left: 0 }); // no cap of their own, the server's still holds
      expect(await store.take(caps(a, { feature: 'supp' }))).toEqual({ ok: true, left: 1 }); // each feature counts apart
      expect(await store.take(caps(b, { feature: 'receipt', server: 0 }))).toMatchObject({ ok: false, scope: 'server' });
    }
  });

  it('a limit that is a fraction or a very large number still works', async () => {
    const a = await newUser('a');
    expect(await dbUseCaps(app).take(caps(a, { person: 2.5, server: 1e10 }))).toEqual({ ok: true, left: 1 });
    expect(await dbUseCaps(app).left(caps(a, { person: Infinity, server: 150.5 }))).toBe(149);
  });

  it('clears ended rows, and reads them as unused', async () => {
    const [a, b] = [await newUser('a'), await newUser('b')];
    await dbUseCaps(app).take(caps(a));
    await endAll();
    expect(await dbUseCaps(app).left(caps(a))).toBe(2);
    await dbUseCaps(app).take(caps(b));
    expect((await owner.selectFrom('use_counts').select('user_id').execute()).map(r => String(r.user_id))).toEqual([b]);
  });

  it('the API role has the functions and nothing on the tables, and no account means no answer', async () => {
    for (const table of ['use_counts', 'use_totals']) {
      for (const right of ['select', 'insert', 'update', 'delete']) {
        const { rows } = await sql<{ t: boolean }>`select has_table_privilege('ironlog_app', ${`public.${table}`}, ${right}) as t`.execute(owner);
        expect(rows[0]!.t, `${table}: ${right}`).toBe(false);
      }
    }
    await expect(sql`select use_cap_state('label', 1, 1)`.execute(app)).rejects.toThrow(/no signed-in user/);
    await expect(sql`select use_cap_take('label', 1, 1)`.execute(app)).rejects.toThrow(/no signed-in user/);
  });
});
