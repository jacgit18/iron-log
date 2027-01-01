import { sql, type Kysely } from 'kysely';
import { inUserTransaction } from './auth.ts';
import type { DB } from './db/types.ts';

// The assistant's saved spend (brief assistant-spend-cap, ADR 207): what this account and the whole server have spent in their current 24 hours,
// kept in Postgres so a restart, deploy or second instance sees the same totals. Every read and write goes through the three database functions
// of migration 20270101000001 (the API role has no grant on the tables). Every method may throw; the caller decides what a failure means.

/** Both totals inside their 24 hours, and the seconds each window has left (0 when there is none). */
export interface SpendState { personUsd: number; personResetSec: number; serverUsd: number; serverResetSec: number }

/** One account's view of the two caps. */
export interface Ledger {
  state(): Promise<SpendState>;
  /** Holds `amount` against both totals only when both are under their cap and have at least `need` left, in one step. `state` is from before the hold. */
  hold(amount: number, need: number): Promise<{ held: boolean; state: SpendState }>;
  /** Adds a cost, or gives part of a hold back (below zero). */
  add(usd: number): Promise<void>;
}

const num = (o: Record<string, unknown>, k: keyof SpendState): number => {
  const n = Number(o[k]);
  if (o[k] === null || o[k] === undefined || !Number.isFinite(n)) throw new Error('unreadable assistant spend');
  return n;
};
const readState = (o: Record<string, unknown>): SpendState => ({ personUsd: num(o, 'personUsd'), personResetSec: num(o, 'personResetSec'), serverUsd: num(o, 'serverUsd'), serverResetSec: num(o, 'serverResetSec') });

export function dbLedger(db: Kysely<DB>, userId: string, personMax: number, serverMax: number): Ledger {
  return {
    state: () => inUserTransaction(db, userId, async trx => readState((await sql<{ r: Record<string, unknown> }>`select assistant_spend_state() as r`.execute(trx)).rows[0]!.r)),
    hold: (amount, need) => inUserTransaction(db, userId, async trx => {
      const r = (await sql<{ r: Record<string, unknown> }>`select assistant_spend_hold(${amount}, ${need}, ${personMax}, ${serverMax}) as r`.execute(trx)).rows[0]!.r;
      return { held: r.held === true, state: readState(r) };
    }),
    add: usd => inUserTransaction(db, userId, async trx => { await sql`select assistant_spend_add(${usd})`.execute(trx); }),
  };
}
