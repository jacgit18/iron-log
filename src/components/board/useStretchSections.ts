import { useCallback, useState } from 'react';
import type { StretchPhase } from '../../types.ts';
import { occKey, readOccOpen, writeOccOpen } from '../../lib/occFoldOpen.js';
import { useGroupFold, type FoldGroup } from '../stretches/useGroupFold.js';

// The folds the Board's stretch sections share, held once by the Board so every day draws the same state: the groups that are shut (remembered on this device, the same keys as the
// Stretches page) and the phone's Occasional fold per section and day (lib/occFoldOpen.ts).
export function useStretchSections() {
  const fold = useGroupFold();
  const [occOpen, setOccOpen] = useState<Record<string, boolean>>(readOccOpen);
  const toggleOcc = useCallback((p: StretchPhase, d: number) => setOccOpen(v => { const k = occKey(p, d); const next = !v[k]; writeOccOpen(p, d, next); return { ...v, [k]: next }; }), []);
  const toggleGroup = useCallback((g: FoldGroup) => fold.set([g], !fold.closed(g)), [fold]);
  return { fold, toggleGroup, occOpen, toggleOcc };
}
export type StretchSections = ReturnType<typeof useStretchSections>;
