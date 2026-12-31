import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script
import { DEFAULT_ARGS, plan, SECRET_NAME } from './draft-eval-run.mjs';

// scripts/draft-eval-run.mjs reads the assistant key from Secret Manager and runs the paid eval; only the pure part is tested, so no secret is read and nothing is sent.
describe('plan', () => {
  it('no argument runs the live shrink check, cases 3 and 11', () => {
    expect(plan([])).toEqual({ dry: false, args: DEFAULT_ARGS });
    expect(DEFAULT_ARGS).toEqual(['--only=3,11', '--print=11']);
  });
  it('--dry is the wrapper\'s own flag and is not passed on', () => {
    expect(plan(['--dry'])).toEqual({ dry: true, args: DEFAULT_ARGS });
    expect(plan(['--only=2,10', '--dry'])).toEqual({ dry: true, args: ['--only=2,10'] });
  });
  it('any draft-eval argument replaces the default', () => {
    expect(plan(['--only=2,10']).args).toEqual(['--only=2,10']);
  });
  it('names the same secret the deploy script maps to ASSISTANT_API_KEY', () => {
    expect(SECRET_NAME).toBe('iron-log-assistant-api-key');
  });
});
