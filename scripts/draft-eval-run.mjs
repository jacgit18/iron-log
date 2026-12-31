#!/usr/bin/env node
// Runs scripts/draft-eval.mjs with the assistant's Claude key read from Secret Manager, so nobody pastes it (the key is never printed).
// PAID: the owner runs it and approves the spend (draft-eval.mjs says so); an agent never runs it. Default is the live check of the revision shrink guard
// (ADR 163 and the 2026-12 draft summary fix): case 3, then case 11 (a one-exercise swap of draft 3), about $0.05 to $0.30.
//
//   node scripts/draft-eval-run.mjs [--dry] [draft-eval arguments]     default arguments: --only=3,11 --print=11
//
// --dry prints the command and reads nothing. Needs `gcloud auth login` as a person who may read the secret (the helper explains a failure).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { secret } from './lib/gcloud-secret.mjs';

export const SECRET_NAME = 'iron-log-assistant-api-key';
export const DEFAULT_ARGS = ['--only=3,11', '--print=11'];

/** The wrapper's flags split from the draft-eval arguments; no draft-eval argument means the default check. */
export function plan(argv) {
  const dry = argv.includes('--dry');
  const rest = argv.filter(a => a !== '--dry');
  return { dry, args: rest.length ? rest : DEFAULT_ARGS };
}

export function main(argv = process.argv.slice(2)) {
  const { dry, args } = plan(argv);
  const root = fileURLToPath(new URL('..', import.meta.url));
  const cmd = ['node_modules/.bin/tsx', 'scripts/draft-eval.mjs', ...args];
  if (dry) { console.log(`Would read the secret ${SECRET_NAME} and run in ${root}:\n  ${cmd.join(' ')}\nNothing was read or sent.`); return 0; }
  const r = spawnSync(cmd[0], cmd.slice(1), { cwd: root, stdio: 'inherit', env: { ...process.env, ASSISTANT_API_KEY: secret(SECRET_NAME) } });
  if (r.error) { console.error(`Could not run ${cmd[0]} (${r.error.code ?? r.error.message}). Run npm ci first.`); return 1; }
  return r.status ?? 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
