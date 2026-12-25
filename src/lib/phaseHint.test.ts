import { describe, expect, it } from 'vitest';
import { otherPhaseHint } from './phaseHint.js';
import { PHASES } from './data.js';
import type { LogEntry } from '../types.ts';

const e = (d: string, ph: LogEntry['ph'], w: number | null, extra: Partial<LogEntry> = {}): LogEntry => ({ d, ph, w, s: 3, r: 10, ...extra });

describe('otherPhaseHint', () => {
  it('names the last weight lifted in another phase when this phase has no session', () => {
    expect(otherPhaseHint([e('2026-11-02', 'hyp', 25)], 'strength')).toBe(`Last in ${PHASES.hyp.label}: 25 lb`);
  });
  it('takes the latest session of any other phase', () => {
    expect(otherPhaseHint([e('2026-10-01', 'hyp', 20), e('2026-11-01', 'iso', 30)], 'strength')).toBe(`Last in ${PHASES.iso.label}: 30 lb`);
  });
  it('is silent once this phase has a session you logged yourself', () => {
    expect(otherPhaseHint([e('2026-11-02', 'hyp', 25), e('2026-11-09', 'strength', 40)], 'strength')).toBeNull();
  });
  it('ignores check-offs: a plan ticked off is not a lift, in this phase or another', () => {
    expect(otherPhaseHint([e('2026-11-02', 'strength', 40, { auto: true })], 'strength')).toBeNull();
    expect(otherPhaseHint([e('2026-11-02', 'hyp', 25, { auto: true })], 'strength')).toBeNull();
    expect(otherPhaseHint([e('2026-10-01', 'hyp', 20), e('2026-11-02', 'iso', 99, { auto: true })], 'strength')).toBe(`Last in ${PHASES.hyp.label}: 20 lb`);
  });
  it('skips sessions with no weight (bodyweight)', () => {
    expect(otherPhaseHint([e('2026-11-02', 'hyp', null)], 'strength')).toBeNull();
  });
  it('reads "with no phase" for a session logged without one, and is silent for a phase-less card that has such a session', () => {
    expect(otherPhaseHint([e('2026-11-02', null, 25)], 'strength')).toBe('Last logged with no phase: 25 lb');
    expect(otherPhaseHint([e('2026-11-02', null, 25)], null)).toBeNull();
  });
  it('is null with no history', () => {
    expect(otherPhaseHint(undefined, 'strength')).toBeNull();
    expect(otherPhaseHint([], 'strength')).toBeNull();
  });
});
