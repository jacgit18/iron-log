/* The Max heart rate field in Settings (brief cardio-zones): the typed text in, what to save and what to say out. Pure; the row only wires it. */
import type { HrZones } from '../shared/hrZones.js';
import { MAX_HR_MAX, MAX_HR_MIN, loggedMaxHr, validMaxHr } from '../shared/hrZones.js';

/** The text typed so far: a whole number (digits only) is saved when it is 100 to 230; blank clears it; anything else is an error and nothing is saved. */
export function maxHrFromText(text: string): { kind: 'clear' } | { kind: 'save'; value: number } | { kind: 'error'; error: string } {
  const t = text.trim();
  if (t === '') return { kind: 'clear' };
  if (!/^\d+$/.test(t)) return { kind: 'error', error: 'Use a whole number of beats per minute, with no spaces, letters or decimal point.' };
  const n = Number(t);
  return validMaxHr(n) ? { kind: 'save', value: n } : { kind: 'error', error: `A max heart rate is between ${MAX_HR_MIN} and ${MAX_HR_MAX} bpm.` };
}

/** The config value after the edit: `maxHr` set or removed, unknown keys kept, `undefined` when nothing is left. */
export function withMaxHr(cur: HrZones | undefined, value: number | null): HrZones | undefined {
  const { maxHr: _m, ...rest } = cur || {};
  const out: HrZones = value == null ? rest : { ...rest, maxHr: value };
  return Object.keys(out).length ? out : undefined;
}

/** The line under the field: the error, else which number is in use (and a note when a logged max is higher than the typed one). */
export function maxHrNote(typed: number | undefined, highestLogged: number | null): string {
  if (typed != null) return highestLogged != null && highestLogged > typed ? `Using ${typed}. You logged ${Math.round(highestLogged)}, above this.` : `Using ${typed}.`;
  if (loggedMaxHr(highestLogged)) return `Using ${Math.round(highestLogged)}, the highest max heart rate you logged. Type your own to replace it.`;
  return 'Not set. Add it to see the bpm band of a Zone target.';
}
