/* Cardio zones for the screens (brief cardio-zones, ADR 198): which max heart rate is in use, which zone an exercise's target names, and the band and chip text.
   The maths is in src/shared/hrZones.ts; this reads the config, the programs and the logs. Pure helpers only. */
import type { Cfg, LogEntry, Logs, Program } from '../types.ts';
import { bandOf, bandText, inZone, maxHrInUse, type ZoneVerdict } from '../shared/hrZones.js';
import { highestLoggedHrMax, cardioSetOf, parseCardioRx } from './cardio.js';
import { slotsFor } from './data.js';
import { phaseOf, rxOf } from './logic.js';

type WeekIn = Parameters<typeof phaseOf>[1];
const NO_WEEK = {} as WeekIn; // phaseOf reads `week.ph || {}`: no week means no week pick

// The highest logged hrMax scans every cardio entry, and the Board asks once per zone row on every render: remember it per logs object (the store replaces `logs` on every change).
const highestMemo = new WeakMap<Logs, number | null>();
const highestOf = (logs: Logs): number | null => { if (!highestMemo.has(logs)) highestMemo.set(logs, highestLoggedHrMax(logs)); return highestMemo.get(logs) ?? null; };

/** The max heart rate in use and where it came from (typed, else the highest logged `hrMax`). */
export const maxHrOf = (cfg: Pick<Cfg, 'hrZones'>, logs: Logs) => maxHrInUse(cfg.hrZones?.maxHr, highestOf(logs));

/** The target text (`rx`) of a cardio exercise as it reads today: the card of its most recent session wins when it is still in a program; else the first card holding it; else ''. With `week` the week's phase pick counts, as on the Board row. */
export function cardioRxOf(cfg: Cfg, programs: Record<string, Program>, logs: Logs, ex: string, week?: WeekIn): string {
  const cards: { sl: ReturnType<typeof slotsFor>[number] }[] = [];
  Object.values(programs).forEach(p => { try { slotsFor(p).forEach(sl => cards.push({ sl })); } catch { /* a malformed program has no cards */ } });
  const rxIn = (slotId: string | undefined): string | null => {
    for (const { sl } of cards) {
      if (slotId && sl.id !== slotId) continue;
      const idx = sl.items.findIndex(x => x.ex === ex); if (idx < 0) continue;
      return rxOf(cfg, sl.items[idx]!, phaseOf(cfg, week ?? NO_WEEK, sl, idx));
    }
    return null;
  };
  const recent = [...(logs[ex] || [])].filter(e => e.slot).sort((a, b) => b.d.localeCompare(a.d)); // sort-ok: ISO date strings
  for (const e of recent) { const r = rxIn(e.slot); if (r != null) return r; }
  return rxIn(undefined) ?? '';
}

/** The zone a target text names (1 to 5), or null. */
export const zoneOfRx = (rx: string | null | undefined): number | null => parseCardioRx(rx).zone ?? null;

/** A session's average heart rate against a target zone with the max in use; null when any piece is missing. */
export function sessionVerdict(e: LogEntry, zone: number | null, max: number | null): ZoneVerdict | null {
  if (zone == null) return null;
  const hr = cardioSetOf(e).hr;
  return typeof hr === 'number' ? inZone(hr, zone, max) : null;
}

/** `Zone 2 · 114 to 132 bpm`, or `Zone 2` with no max. */
export function zoneTargetText(zone: number, max: number | null): string {
  const b = bandOf(zone, max);
  return b ? `Zone ${zone} · ${bandText(b)}` : `Zone ${zone}`;
}

/** The band hint under the heart-rate fields of the Cardio body: the band (or the set-a-max note) and, once an average is typed, the verdict. */
export function zoneHint(zone: number, max: number | null, hrText: string): { line: string; verdict: ZoneVerdict | null } {
  const b = bandOf(zone, max);
  const line = b ? `Zone ${zone}: ${bandText(b)}` : `Zone ${zone}. Set your max heart rate in Settings to see the band.`;
  const n = Number(hrText.trim());
  return { line, verdict: hrText.trim() !== '' && Number.isInteger(n) ? inZone(n, zone, max) : null };
}
