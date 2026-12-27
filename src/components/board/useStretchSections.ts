import { useCallback, useState } from 'react';
import type { StretchPhase } from '../../types.ts';
import { occKey, readOccOpen, writeOccOpen } from '../../lib/occFoldOpen.js';
import { readSectionChoices, writeSectionChoice, type SectionChoice } from '../../lib/sectionFold.js';
import { useGroupFold, type FoldGroup } from '../stretches/useGroupFold.js';

// The folds the Board's stretch sections share, held once by the Board so every day draws the same state: the groups that are shut (remembered on this device, the keys groupFold.ts defines) and the phone's Occasional fold per section and day (lib/occFoldOpen.ts).
export function useStretchSections() {
  const fold = useGroupFold();
  const [occOpen, setOccOpen] = useState<Record<string, boolean>>(readOccOpen);
  const toggleOcc = useCallback((p: StretchPhase, d: number) => setOccOpen(v => { const k = occKey(p, d); const next = !v[k]; writeOccOpen(p, d, next); return { ...v, [k]: next }; }), []);
  const [secChoice, setSecChoice] = useState<Partial<Record<StretchPhase, SectionChoice>>>(readSectionChoices); // a phone's section bars: the owner's open or shut choice per section (lib/sectionFold.ts)
  const setSection = useCallback((p: StretchPhase, open: boolean) => { const c: SectionChoice = open ? 'open' : 'shut'; writeSectionChoice(p, c); setSecChoice(v => ({ ...v, [p]: c })); }, []);
  const showSection = useCallback((p: StretchPhase) => setSecChoice(v => (v[p] ? v : { ...v, [p]: 'open' })), []); // opens a section for now without remembering it: a stretch was just added to a section that is shut by default
  const toggleGroup = useCallback((g: FoldGroup) => fold.set([g], !fold.closed(g)), [fold]);
  return { fold, toggleGroup, occOpen, toggleOcc, secChoice, setSection, showSection };
}
export type StretchSections = ReturnType<typeof useStretchSections>;
