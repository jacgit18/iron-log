/* ---------- Heart-rate zones (brief cardio-zones, ADR 198) ----------
   Five zones as a share of the maximum heart rate. A zone is always computed from a heart rate and a max, never stored (a stored zone goes stale the moment the max changes).
   `cfg.hrZones` keeps the one typed number, `maxHr`, and any key a newer build wrote (ADR 122). Framework-free, so the client and the API share it (ADR 015). */
import { keepUnknownKeys } from './unknownKeys.js';

export interface HrZones { maxHr?: number }

export const MAX_HR_MIN = 100;
export const MAX_HR_MAX = 230;
/** The lowest logged max heart rate taken as a real max when none is typed: a session's peak on an easy day (110) is not your max. Typing your own can go down to MAX_HR_MIN. */
export const LOGGED_MAX_FLOOR = 140;
export const loggedMaxHr = (n: number | null | undefined): n is number => n != null && Math.round(n) >= LOGGED_MAX_FLOOR && Math.round(n) <= MAX_HR_MAX;
/** The lower edge of zones 1 to 5, then the top (percent of max): 50, 60, 70, 80, 90, 100. */
export const ZONE_PCT = [50, 60, 70, 80, 90, 100] as const;

export const validMaxHr = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= MAX_HR_MIN && n <= MAX_HR_MAX;

/** Anything in, a clean `cfg.hrZones` or `undefined` when nothing is left: a valid `maxHr` plus the unknown keys a newer build wrote. */
export function cleanHrZones(v: unknown): HrZones | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const out: Record<string, unknown> = { ...keepUnknownKeys(o, ['maxHr']) };
  if (validMaxHr(o.maxHr)) out.maxHr = o.maxHr;
  return Object.keys(out).length ? (out as HrZones) : undefined;
}

/** The max heart rate in use: the typed one, else the highest logged (only when it is 140 to 230: a session's peak on an easy day is not your max), else none. `source` says which, so Settings can name it. */
export function maxHrInUse(typed: number | undefined, highestLogged: number | null): { max: number | null; source: 'typed' | 'logged' | null } {
  if (validMaxHr(typed)) return { max: typed, source: 'typed' };
  if (loggedMaxHr(highestLogged)) return { max: Math.round(highestLogged), source: 'logged' };
  return { max: null, source: null };
}

/** The zone (1 to 5) a heart rate is in: under 50 percent of max is none, at or above max is Zone 5; none when the heart rate or max is missing. Whole-number maths, no rounding drift. */
export function zoneOf(bpm: number | null | undefined, max: number | null | undefined): number | null {
  if (!bpm || !max || bpm <= 0 || max <= 0) return null;
  for (let z = 5; z >= 1; z--) if (bpm * 100 >= max * ZONE_PCT[z - 1]!) return z;
  return null;
}

/** The bpm band of a zone, both ends whole bpm and in the zone: `lo` is the zone's lower edge rounded up; `hi` is one under the next zone's edge (Zone 5 ends at max). Null without a max or for a bad zone. */
export function bandOf(zone: number, max: number | null | undefined): { lo: number; hi: number } | null {
  if (!max || max <= 0 || !Number.isInteger(zone) || zone < 1 || zone > 5) return null;
  const lo = Math.ceil((max * ZONE_PCT[zone - 1]!) / 100);
  const hi = zone === 5 ? max : Math.ceil((max * ZONE_PCT[zone]!) / 100) - 1;
  return { lo, hi };
}

export type ZoneVerdict = 'in' | 'above' | 'below';
/** An average heart rate against a target zone: in it, over it (a higher zone), or under it (a lower zone or under 50 percent). Null without a heart rate or a max. */
export function inZone(avg: number | null | undefined, zone: number, max: number | null | undefined): ZoneVerdict | null {
  if (!avg || !max || avg <= 0 || max <= 0 || !Number.isInteger(zone) || zone < 1 || zone > 5) return null;
  const z = zoneOf(avg, max);
  if (z == null || z < zone) return 'below';
  return z === zone ? 'in' : 'above';
}

export const VERDICT_TEXT: Record<ZoneVerdict, string> = { in: 'In zone', above: 'Above', below: 'Below' };
/** `114 to 132 bpm`. */
export const bandText = (b: { lo: number; hi: number }): string => `${b.lo} to ${b.hi} bpm`;
