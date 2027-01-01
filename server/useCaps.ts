import { sql, type Kysely } from 'kysely';
import { inUserTransaction } from './auth.ts';
import { dayCap } from './dayCap.ts';
import type { DB } from './db/types.ts';

// The daily caps on the calls that cost money (brief saved-day-caps, ADR 209): the three photo scans and Fill nutrition. Each has one cap a
// person and one for the whole server, over a rolling 24 hours, kept in Postgres so a restart, deploy or second instance sees the same counts.
// Every read and write goes through the two database functions of migration 20270101000002 (the API role has no grant on the tables). The free
// lookups keep dayCap.ts (in memory). Every method may throw; the caller then makes no paid call.

export type Feature = 'label' | 'receipt' | 'supp' | 'ingredients';

/** One feature's caps for one request. `person: null` means this account has none of its own (an admin's receipts). */
export interface Caps { feature: Feature; userId: string; person: number | null; server: number }

/** `left` is the lower of the person's and the server's remaining uses. */
export type Take =
  | { ok: true; left: number }
  | { ok: false; scope: 'person' | 'server'; retryAfterSec: number };

export interface UseCaps {
  /** Counts one use for the account and the server together, or neither. */
  take(caps: Caps): Promise<Take>;
  /** What is left now. Counts nothing. */
  left(caps: Caps): Promise<number>;
}

interface State { personLeft: number | null; personResetSec: number; serverLeft: number; serverResetSec: number }

const DAY_SEC = 24 * 60 * 60;
const lower = (s: State): number => (s.personLeft === null ? s.serverLeft : Math.min(s.personLeft, s.serverLeft));
/** The refusal: the server when it is full, else the person; the wait is until every full window has ended. */
const refusal = (s: State): Take => {
  const server = s.serverLeft <= 0, person = s.personLeft !== null && s.personLeft <= 0;
  const wait = Math.max(server ? s.serverResetSec : 0, person ? s.personResetSec : 0);
  return { ok: false, scope: server ? 'server' : 'person', retryAfterSec: wait || DAY_SEC };
};

const readState = (o: Record<string, unknown>): State => {
  const num = (k: keyof State): number => {
    const n = Number(o[k]);
    if (o[k] === null || o[k] === undefined || !Number.isFinite(n)) throw new Error('unreadable use count');
    return n;
  };
  return { personLeft: o.personLeft === null ? null : num('personLeft'), personResetSec: num('personResetSec'), serverLeft: num('serverLeft'), serverResetSec: num('serverResetSec') };
};

/** The functions take integers; a limit set to a fraction or a very large number (an env var) must not turn the feature off. */
const int = (n: number): number => Math.min(2_147_483_647, Math.floor(n));
const whole = (c: Caps): Caps => ({ ...c, person: c.person === null ? null : int(c.person), server: int(c.server) });

export function dbUseCaps(db: Kysely<DB>): UseCaps {
  const saved: UseCaps = {
    take: ({ feature, userId, person, server }) => inUserTransaction(db, userId, async trx => {
      const r = (await sql<{ r: Record<string, unknown> }>`select use_cap_take(${feature}, ${person}::integer, ${server}::integer) as r`.execute(trx)).rows[0]!.r;
      const state = readState(r);
      return r.ok === true ? { ok: true, left: lower(state) } : refusal(state);
    }),
    left: ({ feature, userId, person, server }) => inUserTransaction(db, userId, async trx =>
      lower(readState((await sql<{ r: Record<string, unknown> }>`select use_cap_state(${feature}, ${person}::integer, ${server}::integer) as r`.execute(trx)).rows[0]!.r))),
  };
  return { take: c => saved.take(whole(c)), left: c => saved.left(whole(c)) };
}

/** The same rules in this instance's memory: for routers built without a database (unit tests). The app passes `dbUseCaps`. */
export function memoryUseCaps(now: () => number = Date.now): UseCaps {
  const daily = dayCap(now);
  const keys = ({ feature, userId }: Caps) => ({ mine: `${feature}:${userId}`, all: feature });
  const remaining = (c: Caps): { personLeft: number | null; serverLeft: number } => {
    const k = keys(c);
    return { personLeft: c.person === null ? null : daily.left(k.mine, c.person), serverLeft: daily.left(k.all, c.server) };
  };
  return {
    async take(c) {
      const k = keys(c), before = remaining(c);
      const full = before.serverLeft <= 0 || (before.personLeft !== null && before.personLeft <= 0);
      if (full) {
        // `take` on a full window counts nothing and says how long it still runs.
        const wait = (key: string, max: number) => { const t = daily.take(key, max); return t.ok ? 0 : t.retryAfterSec; };
        return refusal({ ...before, serverResetSec: before.serverLeft <= 0 ? wait(k.all, c.server) : 0, personResetSec: before.personLeft !== null && before.personLeft <= 0 ? wait(k.mine, c.person!) : 0 });
      }
      if (c.person !== null) daily.take(k.mine, c.person);
      daily.take(k.all, c.server);
      return { ok: true, left: lower({ ...remaining(c), personResetSec: 0, serverResetSec: 0 }) };
    },
    async left(c) { return lower({ ...remaining(c), personResetSec: 0, serverResetSec: 0 }); },
  };
}
