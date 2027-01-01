import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { sql, type Kysely } from 'kysely';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.ts';
import { answerQuestion, RESERVE_USD, type AssistantDeps, type Event } from './assistant.ts';
import { dbLedger, type Ledger } from './assistantSpend.ts';
import { inUserTransaction } from './auth.ts';
import { createDb } from './db/connection.ts';
import type { DB } from './db/types.ts';
import { startTestDatabase } from './test/postgres.ts';
import { cfgFrom, type AssistantData } from '../src/shared/assistantFacts.ts';

// The saved spend caps (brief assistant-spend-cap, ADR 207), on a real database, with the app connected as the restricted role it runs as.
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
  await owner.deleteFrom('users').execute(); // cascades to the person rows
  await owner.deleteFrom('assistant_spend_total').execute();
});
afterEach(async () => {
  for (const s of servers.splice(0)) await new Promise<void>(done => s.close(() => done()));
});

const data: AssistantData = { cfg: cfgFrom({}), programs: {}, today: '2026-12-20', logs: {} };
const COST = 0.3; // 100,000 in and 10,000 out at Sonnet prices
const answer = () => new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: 100_000, output_tokens: 10_000 } }), { status: 200 });
const model = () => vi.fn(async () => answer()) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

/** A fresh app on the shared database: what a restart, a deploy or a second instance is to the caps. */
async function start(assistant: AssistantDeps, db: Kysely<DB> = app) {
  const server = createApp({ db, assistant: { key: 'k', load: async () => data, ...assistant } }).listen(0);
  servers.push(server);
  await new Promise(done => server.once('listening', done));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const headers = (who: string) => ({ 'x-client-version': 'test-1', 'x-dev-user': who, 'content-type': 'application/json' });
  const ask = async (who: string) => {
    const res = await fetch(`${base}/assistant/chat`, { method: 'POST', headers: headers(who), body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }) });
    const raw = await res.text();
    return { status: res.status, body: res.headers.get('content-type')?.includes('ndjson') ? undefined : (JSON.parse(raw) as Record<string, unknown>) };
  };
  const status = async (who: string) => (await (await fetch(`${base}/assistant/status`, { headers: headers(who) })).json()) as Record<string, unknown>;
  const account = async (who: string, path: 'erase-data' | 'delete', confirm: string) => (await fetch(`${base}/account/${path}`, { method: 'POST', headers: headers(who), body: JSON.stringify({ confirm }) })).status;
  return { ask, status, account };
}

const idOf = async (who: string) => String((await owner.selectFrom('users').select('id').where('auth_user_id', '=', `dev:${who}`).executeTakeFirstOrThrow()).id);
const newUser = async (name: string) => String((await owner.insertInto('users').values({ auth_user_id: name }).returning('id').executeTakeFirstOrThrow()).id);
const serverUsd = async () => Number((await owner.selectFrom('assistant_spend_total').select('usd').executeTakeFirst())?.usd ?? 0);
const personUsd = async (id: string) => Number((await owner.selectFrom('assistant_spend').select('usd').where('user_id', '=', id).executeTakeFirst())?.usd ?? 0);
const dayAgo = sql<Date>`now() - interval '25 hours'`;

describe('the caps survive a restart', () => {
  it("keeps a person's spent cap for a new instance, and refuses before any model call", async () => {
    const first = await start({ fetch: model(), userDailyUsd: 0.25 });
    expect((await first.ask('ana')).status).toBe(200);
    expect(await personUsd(await idOf('ana'))).toBeCloseTo(COST, 8); // the hold was given back

    const m = model();
    const again = await start({ fetch: m, userDailyUsd: 0.25 });
    const r = await again.ask('ana');
    expect(r.status).toBe(503);
    expect(r.body).toMatchObject({ why: 'cap' });
    expect(r.body!.retryAfterSec).toBeGreaterThan(86_000);
    expect(await again.status('ana')).toMatchObject({ capped: true });
    expect(m).not.toHaveBeenCalled();
    expect((await again.ask('ben')).status).toBe(200); // another account has its own total
  });

  it("keeps the server's cap for everyone on a new instance", async () => {
    expect((await (await start({ fetch: model(), dailyUsd: 0.25 })).ask('ana')).status).toBe(200);
    const m = model();
    const r = await (await start({ fetch: m, dailyUsd: 0.25 })).ask('ben');
    expect(r.body).toMatchObject({ why: 'cap' });
    expect(m).not.toHaveBeenCalled();
  });

  it('opens again once the 24 hours have ended, and removes the ended rows', async () => {
    const s = await start({ fetch: model(), userDailyUsd: 0.25, dailyUsd: 0.25 });
    await s.ask('ana');
    await owner.updateTable('assistant_spend').set({ started_at: dayAgo }).execute();
    await owner.updateTable('assistant_spend_total').set({ started_at: dayAgo }).execute();
    expect(await s.status('ana')).not.toHaveProperty('capped');
    expect((await s.ask('ben')).status).toBe(200);
    expect((await owner.selectFrom('assistant_spend').select('user_id').execute()).map(r => String(r.user_id))).toEqual([await idOf('ben')]);
    expect(await serverUsd()).toBeCloseTo(COST, 8); // a new window, not added to the old one
  });
});

describe('questions sent at once', () => {
  // The model holds every call open until all the questions have been admitted or refused.
  const gated = () => {
    let release = () => {};
    const gate = new Promise<void>(done => { release = done; });
    const fn = vi.fn(async () => { await gate; return answer(); });
    return { fetch: fn as unknown as typeof fetch, calls: () => fn.mock.calls.length, release: () => release() };
  };
  const race = async (who: string[], caps: AssistantDeps) => {
    const m = gated();
    const instances = [await start({ ...caps, fetch: m.fetch }), await start({ ...caps, fetch: m.fetch })];
    let refused = 0;
    const all = who.map(async (w, i) => { const r = await instances[i % 2]!.ask(w); if (r.status === 503) refused++; return r; });
    await vi.waitFor(() => expect(refused + m.calls()).toBe(who.length), { timeout: 10_000 });
    m.release();
    const done = await Promise.all(all);
    return { calls: m.calls(), ok: done.filter(r => r.status === 200).length, caps: done.filter(r => r.body?.why === 'cap').length };
  };

  it("one person: only as many as the holds fit, on two instances", async () => {
    const s = await start({ fetch: model() });
    await s.status('ana');
    expect(await race(Array.from({ length: 6 }, () => 'ana'), { userDailyUsd: RESERVE_USD })).toEqual({ calls: 1, ok: 1, caps: 5 });
  });

  // The same, without luck: one account's check and hold is left uncommitted, and the next account's must wait for it and then see it.
  it('a second check and hold waits for the first to be saved', async () => {
    const [a, b] = [await newUser('a'), await newUser('b')];
    const holdSql = sql<{ r: { held: boolean } }>`select assistant_spend_hold(${RESERVE_USD}, 0, 1, ${RESERVE_USD}) as r`;
    let second: Promise<{ held: boolean }> | undefined;
    let settled = false;
    await inUserTransaction(app, a, async trx => {
      expect((await holdSql.execute(trx)).rows[0]!.r.held).toBe(true);
      second = dbLedger(app, b, 1, RESERVE_USD).hold(RESERVE_USD, 0).finally(() => { settled = true; });
      await new Promise(done => setTimeout(done, 300));
      expect(settled).toBe(false);
    });
    expect((await second!).held).toBe(false);
  });

  it("a second check and hold for the same account waits too, against the person's cap", async () => {
    const a = await newUser('a');
    let second: Promise<{ held: boolean }> | undefined;
    let settled = false;
    await inUserTransaction(app, a, async trx => {
      const first = await sql<{ r: { held: boolean } }>`select assistant_spend_hold(${RESERVE_USD}, 0, ${RESERVE_USD}, 5) as r`.execute(trx);
      expect(first.rows[0]!.r.held).toBe(true);
      second = dbLedger(app, a, RESERVE_USD, 5).hold(RESERVE_USD, 0).finally(() => { settled = true; });
      await new Promise(done => setTimeout(done, 300));
      expect(settled).toBe(false);
    });
    expect((await second!).held).toBe(false);
  });

  it('different people: the server cap admits one', async () => {
    expect(await race(['ana', 'ben', 'cat', 'dee', 'eve', 'fay'], { dailyUsd: RESERVE_USD })).toEqual({ calls: 1, ok: 1, caps: 5 });
  });
});

describe('a wait on one account\'s row', () => {
  it('does not stall anyone else\'s spend', async () => {
    const [a, b] = [await newUser('a'), await newUser('b')];
    let waiting: Promise<unknown> | undefined;
    await owner.transaction().execute(async tx => {
      await sql`select 1 from users where id = ${a} for update`.execute(tx); // what a sync does
      waiting = dbLedger(app, a, 1, 5).add(0.1);
      await new Promise(done => setTimeout(done, 200));
      await dbLedger(app, b, 1, 5).add(0.2);
      expect((await dbLedger(app, b, 1, 5).hold(RESERVE_USD, 0)).held).toBe(true);
    });
    await waiting;
    expect(await serverUsd()).toBeCloseTo(0.3 + RESERVE_USD, 8);
  });
});

describe('erase and delete', () => {
  it("neither lowers the server total; erase keeps the person's, delete removes it", async () => {
    const s = await start({ fetch: model() });
    await s.ask('ana');
    await s.ask('ben');
    const [ana, ben] = [await idOf('ana'), await idOf('ben')];
    expect(await s.account('ana', 'erase-data', 'ERASE')).toBe(200);
    expect(await personUsd(ana)).toBeCloseTo(COST, 8);
    expect(await serverUsd()).toBeCloseTo(2 * COST, 8);
    expect(await s.account('ben', 'delete', 'DELETE')).toBe(200);
    expect(await owner.selectFrom('assistant_spend').select('user_id').where('user_id', '=', ben).execute()).toEqual([]);
    expect(await serverUsd()).toBeCloseTo(2 * COST, 8);
  });
});

describe('ended rows', () => {
  it('are cleared by a refused request too', async () => {
    const [a, b] = [await newUser('a'), await newUser('b')];
    await dbLedger(app, a, 1, 5).add(0.1);
    await owner.updateTable('assistant_spend').set({ started_at: dayAgo }).execute();
    expect((await dbLedger(app, b, 1, 0.01).hold(RESERVE_USD, 0)).held).toBe(false);
    expect(await owner.selectFrom('assistant_spend').selectAll().execute()).toEqual([]);
  });
});

describe('an account deleted while its question runs', () => {
  it('still counts the cost against the server total', async () => {
    let release = () => {};
    const gate = new Promise<void>(done => { release = done; });
    const fn = vi.fn(async () => { await gate; return answer(); });
    const s = await start({ fetch: fn as unknown as typeof fetch });
    const asked = s.ask('ana');
    await vi.waitFor(() => expect(fn).toHaveBeenCalled());
    expect(await s.account('ana', 'delete', 'DELETE')).toBe(200);
    release();
    expect((await asked).status).toBe(200);
    expect(await serverUsd()).toBeCloseTo(COST, 8);
    expect(await owner.selectFrom('assistant_spend').selectAll().execute()).toEqual([]);
  });
});

describe('a person who leaves before a model call is sent', () => {
  it('is not charged the hold', async () => {
    const left = new AbortController();
    left.abort();
    const a = await newUser('a');
    const ask = model();
    const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await answerQuestion({ key: 'k', model: 'claude-sonnet-5-5', userDailyUsd: 1, dailyUsd: 5, ask, now: () => 0 }, dbLedger(app, a, 1, 5), async () => data, a, [{ role: 'user', content: 'hi' }], () => {}, left.signal);
    quiet.mockRestore();
    expect(ask).not.toHaveBeenCalled();
    expect(await serverUsd()).toBe(0);
  });
});

describe('one account cannot reach another, or the tables', () => {
  it('an account that has spent nothing reads all zeros', async () => {
    expect(await dbLedger(app, await newUser('a'), 1, 5).state()).toEqual({ personUsd: 0, personResetSec: 0, serverUsd: 0, serverResetSec: 0 });
  });

  it('each account reads and changes only its own total', async () => {
    const [a, b] = [await newUser('a'), await newUser('b')];
    const [la, lb] = [dbLedger(app, a, 1, 5), dbLedger(app, b, 1, 5)];
    await la.add(0.4);
    await lb.add(0.1);
    await lb.add(-1); // gives back more than it had
    expect(await la.state()).toMatchObject({ personUsd: 0.4, serverUsd: 0 });
    expect(await lb.state()).toMatchObject({ personUsd: 0, serverUsd: 0 });
  });

  it('a give-back never starts a window', async () => {
    const a = await newUser('a');
    await dbLedger(app, a, 1, 5).add(-0.05);
    expect(await owner.selectFrom('assistant_spend').selectAll().execute()).toEqual([]);
    expect(await owner.selectFrom('assistant_spend_total').selectAll().execute()).toEqual([]);
  });

  it('the API role has the functions and nothing on the tables, and no account means no answer', async () => {
    for (const table of ['assistant_spend', 'assistant_spend_total']) {
      for (const right of ['select', 'insert', 'update', 'delete']) {
        const { rows } = await sql<{ t: boolean }>`select has_table_privilege('ironlog_app', ${`public.${table}`}, ${right}) as t`.execute(owner);
        expect(rows[0]!.t, `${table}: ${right}`).toBe(false);
      }
    }
    await expect(sql`select assistant_spend_state()`.execute(app)).rejects.toThrow(/no signed-in user/);
    await expect(sql`select assistant_spend_add(1)`.execute(app)).rejects.toThrow(/no signed-in user/);
  });
});

describe('when the totals cannot be read or saved', () => {
  it('refuses the question and asks no model', async () => {
    await sql`revoke execute on function assistant_spend_hold(numeric, numeric, numeric, numeric) from ironlog_app`.execute(owner);
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const m = model();
      const r = await (await start({ fetch: m })).ask('ana');
      expect(r.status).toBe(503);
      expect(r.body).toMatchObject({ ok: false, why: 'upstream' });
      expect(m).not.toHaveBeenCalled();
    } finally {
      quiet.mockRestore();
      await sql`grant execute on function assistant_spend_hold(numeric, numeric, numeric, numeric) to ironlog_app`.execute(owner);
    }
  });

  it('stops asking the model once a cost cannot be saved, and says the question may have counted', async () => {
    const ledger: Ledger = {
      state: async () => ({ personUsd: 0, personResetSec: 0, serverUsd: 0, serverResetSec: 0 }),
      hold: async () => ({ held: true, state: await ledger.state() }),
      add: async () => { throw new Error('down'); },
    };
    const ask = vi.fn(async () => new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'get_stalled_exercises', input: {} }], usage: { input_tokens: 1000, output_tokens: 200 } }), { status: 200 }));
    const events: Event[] = [];
    const quiet = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')].map(s => s.mockImplementation(() => {}));
    await answerQuestion({ key: 'k', model: 'claude-sonnet-5-5', userDailyUsd: 1, dailyUsd: 5, ask: ask as unknown as typeof fetch, now: () => 0 }, ledger, async () => data, 'u1', [{ role: 'user', content: 'hi' }], e => events.push(e), new AbortController().signal);
    quiet.forEach(s => s.mockRestore());
    expect(ask).toHaveBeenCalledTimes(1);
    expect(events.at(-1)).toMatchObject({ t: 'error', why: 'upstream', counted: true });
  });

  it('a cost that cannot be saved still answers, and is settled against the hold at the end', async () => {
    const added: number[] = [];
    let fail = true;
    const ledger: Ledger = {
      state: async () => ({ personUsd: 0, personResetSec: 0, serverUsd: 0, serverResetSec: 0 }),
      hold: async () => ({ held: true, state: await ledger.state() }),
      add: async usd => { if (fail) { fail = false; throw new Error('down'); } added.push(usd); },
    };
    const events: Event[] = [];
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    await answerQuestion({ key: 'k', model: 'claude-sonnet-5-5', userDailyUsd: 1, dailyUsd: 5, ask: model(), now: () => 0 }, ledger, async () => data, 'u1', [{ role: 'user', content: 'hi' }], e => events.push(e), new AbortController().signal);
    quiet.mockRestore();
    expect(events.at(-1)).toMatchObject({ t: 'answer' });
    expect(added).toHaveLength(1);
    expect(added[0]).toBeCloseTo(COST - RESERVE_USD, 8);
  });
});
