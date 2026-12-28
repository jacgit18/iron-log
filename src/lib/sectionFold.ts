/* Whether a Board day's stretch section (Pre-workout, Post-workout) is open on a phone, remembered on this device only (browser storage, never synced; brief stretch-phone-sections).
   One key per section, the same on every day (`ironlog:secfold:<phase>` = `open` or `shut`). No key means "use the default": Pre-workout open when the day has stretches in it, Post-workout closed.
   A choice the owner makes wins over the default, even after the section gains or loses its stretches. Nothing here throws: a browser that blocks storage, or a value that is not exactly `open` or `shut`, means no choice. */
import { PHASES } from './stretches.js';
import type { StretchPhase } from '../types.ts';

const PREFIX = 'ironlog:secfold:';

export type SectionChoice = 'open' | 'shut';

/** What a section does with no choice made: Pre-workout is open when it has stretches, Post-workout stays closed. An empty section has no body to open. */
export const sectionDefault = (phase: StretchPhase, count: number): boolean => phase === 'dynamic' && count > 0;

/** Is the section open? The owner's choice wins; with none the default applies. An empty section is never open (the bar is one thin row).
 *  A section holding a cardio row (brief cardio-logging) is open whatever the stored choice says: the row is a tracked item, never to be hidden behind a bar. */
export const sectionOpen = (choice: SectionChoice | undefined, phase: StretchPhase, count: number, cardio = false): boolean => cardio || (count > 0 && (choice ? choice === 'open' : sectionDefault(phase, count)));

/** The remembered choices, by phase. A phase with no (or an unreadable) value has none. */
export function readSectionChoices(storage?: Pick<Storage, 'getItem'>): Partial<Record<StretchPhase, SectionChoice>> {
  const out: Partial<Record<StretchPhase, SectionChoice>> = {};
  try {
    const s = storage ?? localStorage;
    for (const p of PHASES) { const v = s.getItem(PREFIX + p); if (v === 'open' || v === 'shut') out[p] = v; }
  } catch { /* storage blocked: the defaults apply */ }
  return out;
}

/** Remember the owner's choice for a section. */
export function writeSectionChoice(phase: StretchPhase, choice: SectionChoice, storage?: Pick<Storage, 'setItem'>): void {
  if (!PHASES.includes(phase) || (choice !== 'open' && choice !== 'shut')) return;
  try { (storage ?? localStorage).setItem(PREFIX + phase, choice); } catch { /* storage blocked: the section stays as it is until the page is reloaded */ }
}
