/* The Cardio body of the Log sheet and the edit form: text fields in, one validated set out (brief cardio-logging, ADR 182). Time is entered in minutes
   (1 to 1440), effort 1 to 10, distance in km (up to 1000), average and max heart rate 30 to 250 bpm. Blank optional fields are left out of the set. */
import type { LogEntry } from '../types.ts';
import { LIMITS } from '../shared/validate.js';
import { MAX_CARDIO_MIN, cardioSeconds, cardioSet, cardioSetOf } from './cardio.js';

export type CardioFields = { min: string; eff: string; dist: string; hr: string; hrMax: string };

const trim = (n: number, places: number) => String(Math.round(n * 10 ** places) / 10 ** places);
const txt = (n: number | null | undefined, places: number) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? trim(n, places) : '');

/** The form's starting text for an entry (blank for a new session; the planned minutes and effort when the target names them). */
export function cardioFieldsOf(entry: LogEntry | null, plan?: { minutes: number | null; effort: number | null }): CardioFields {
  if (!entry) return { min: plan?.minutes != null ? trim(plan.minutes, 1) : '', eff: plan?.effort != null ? String(plan.effort) : '', dist: '', hr: '', hrMax: '' };
  const s = cardioSetOf(entry); const sec = cardioSeconds(entry);
  return { min: sec > 0 ? trim(sec / 60, 1) : '', eff: txt(s.eff, 0), dist: txt(s.dist, 2), hr: txt(s.hr, 0), hrMax: txt(s.hrMax, 0) };
}

const blank = (v: string) => v.trim() === '';
const toNum = (v: string): number => Number(v.trim().replace(',', '.'));

/** The set to save, or the first thing wrong with the form. Time is required; the rest are optional. */
export function parseCardioFields(f: CardioFields): { ok: true; sec: number; set: ReturnType<typeof cardioSet> } | { ok: false; error: string } {
  if (blank(f.min)) return { ok: false, error: 'Enter the time in minutes.' };
  const min = toNum(f.min);
  if (!Number.isFinite(min) || min < 1 || min > MAX_CARDIO_MIN) return { ok: false, error: `Time must be between 1 and ${MAX_CARDIO_MIN} minutes.` };
  const sec = Math.round(min * 60);
  const opt = (v: string, ok: (n: number) => boolean, msg: string): number | null | string => { if (blank(v)) return null; const n = toNum(v); return Number.isFinite(n) && ok(n) ? n : msg; };
  const eff = opt(f.eff, n => Number.isInteger(n) && n >= LIMITS.effort.min && n <= LIMITS.effort.max, `Effort must be a whole number from ${LIMITS.effort.min} to ${LIMITS.effort.max}.`);
  const dist = opt(f.dist, n => n > 0 && n <= LIMITS.dist.max, `Distance must be more than 0 and at most ${LIMITS.dist.max} km.`);
  const hr = opt(f.hr, n => Number.isInteger(n) && n >= LIMITS.heartRate.min && n <= LIMITS.heartRate.max, `Heart rate must be a whole number from ${LIMITS.heartRate.min} to ${LIMITS.heartRate.max} bpm.`);
  const hrMax = opt(f.hrMax, n => Number.isInteger(n) && n >= LIMITS.heartRate.min && n <= LIMITS.heartRate.max, `Max heart rate must be a whole number from ${LIMITS.heartRate.min} to ${LIMITS.heartRate.max} bpm.`);
  for (const v of [eff, dist, hr, hrMax]) if (typeof v === 'string') return { ok: false, error: v };
  if (typeof hr === 'number' && typeof hrMax === 'number' && hrMax < hr) return { ok: false, error: 'Max heart rate cannot be below the average.' };
  return { ok: true, sec, set: cardioSet({ sec, eff: eff as number | null, dist: dist === null ? null : Math.round((dist as number) * 100) / 100, hr: hr as number | null, hrMax: hrMax as number | null }) };
}
