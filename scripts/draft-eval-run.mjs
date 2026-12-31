#!/usr/bin/env node
// Runs scripts/draft-eval.mjs with the assistant's Claude key read from Secret Manager, so nobody pastes it (the key is never printed).
// PAID: the owner runs it and approves the spend (draft-eval.mjs says so); an agent never runs it. Default is the live check of the revision shrink guard
// (ADR 163 and the 2026-12 draft summary fix): case 3, then case 11 (a one-exercise swap of draft 3), about $0.05 to $0.30.
//
//   node scripts/draft-eval-run.mjs [--dry] [--all] [draft-eval arguments]
//
// Without --only=<cases> only cases 3 and 11 run (so `--model=...` or `--print=3` alone stays cheap); with no --print it also prints case 11. --all runs every case instead
// (about $1.2 to $2.3, per draft-eval.mjs).
//
// --dry prints the command and reads nothing. Needs `gcloud auth login` as a person who may read the secret (the helper explains a failure).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { secret } from './lib/gcloud-secret.mjs';

export const SECRET_NAME = 'iron-log-assistant-api-key';
export const DEFAULT_ONLY = '--only=3,11';
export const DEFAULT_PRINT = '--print=11';

/** The wrapper's flags (--dry, --all) split from the draft-eval arguments. Unless --all or an --only= is given, the cheap check (cases 3 and 11) is added. */
export function plan(argv) {
  const dry = argv.includes('--dry');
  const all = argv.includes('--all');
  const args = argv.filter(a => a !== '--dry' && a !== '--all');
  if (!all && !args.some(a => a.startsWith('--only='))) {
    args.unshift(DEFAULT_ONLY);
    if (!args.some(a => a.startsWith('--print='))) args.push(DEFAULT_PRINT);
  }
  return { dry, all, args };
}

export function main(argv = process.argv.slice(2)) {
  const { dry, args } = plan(argv);
  const root = fileURLToPath(new URL('..', import.meta.url));
  const cmd = ['node_modules/.bin/tsx', 'scripts/draft-eval.mjs', ...args];
  if (dry) { console.log(`Would read the secret ${SECRET_NAME} and run in ${root}:\n  ${cmd.join(' ')}\nNothing was read or sent.`); return 0; }
  if (!existsSync(`${root}${cmd[0]}`)) { console.error(`${cmd[0]} is missing in ${root}. Run npm ci first (nothing was read or sent).`); return 1; }
  const r = spawnSync(cmd[0], cmd.slice(1), { cwd: root, stdio: 'inherit', env: { ...process.env, ASSISTANT_API_KEY: secret(SECRET_NAME) } });
  if (r.error) { console.error(`Could not run ${cmd[0]} (${r.error.code ?? r.error.message}).`); return 1; }
  return r.status ?? 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
