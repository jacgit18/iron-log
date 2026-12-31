import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script
import { DEFAULT_ONLY, DEFAULT_PRINT, plan, SECRET_NAME } from './draft-eval-run.mjs';

// scripts/draft-eval-run.mjs reads the assistant key from Secret Manager and runs the paid eval; only the pure part is tested, so no secret is read and nothing is sent.
describe('plan', () => {
  it('no argument runs the live shrink check, cases 3 and 11, and prints 11', () => {
    expect(plan([])).toEqual({ dry: false, all: false, args: [DEFAULT_ONLY, DEFAULT_PRINT] });
    expect([DEFAULT_ONLY, DEFAULT_PRINT]).toEqual(['--only=3,11', '--print=11']);
  });
  it('an argument other than --only keeps the cheap cases (no surprise full run)', () => {
    expect(plan(['--model=claude-sonnet-5-5']).args).toEqual(['--only=3,11', '--model=claude-sonnet-5-5', '--print=11']);
    expect(plan(['--print=3']).args).toEqual(['--only=3,11', '--print=3']);
  });
  it('--only replaces the default cases and adds no print', () => {
    expect(plan(['--only=2,10']).args).toEqual(['--only=2,10']);
  });
  it('--all runs every case, and --dry and --all are not passed on', () => {
    expect(plan(['--all']).args).toEqual([]);
    expect(plan(['--all', '--model=x'])).toEqual({ dry: false, all: true, args: ['--model=x'] });
    expect(plan(['--only=2,10', '--dry'])).toEqual({ dry: true, all: false, args: ['--only=2,10'] });
  });
  it('names the secret the deploy script maps to ASSISTANT_API_KEY for production', () => {
    const deploy = readFileSync(new URL('./deploy-cloud-run.sh', import.meta.url), 'utf8');
    expect(deploy).toContain('ASSISTANT_SECRET="${SECRET_PREFIX}-assistant-api-key"');
    expect(SECRET_NAME).toBe('iron-log-assistant-api-key');
    expect(deploy).toMatch(/SECRET_PREFIX="iron-log"|SECRET_PREFIX=iron-log/);
  });
});
