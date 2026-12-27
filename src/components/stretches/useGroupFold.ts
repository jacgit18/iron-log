import { useCallback, useState } from 'react';
import type { StretchPhase, StretchTier } from '../../types.ts';
import { groupKey, readGroupClosed, writeGroupClosed } from '../../lib/groupFold.js';

// The shut groups of the Board's stretch sections, remembered on this device (lib/groupFold.ts). Reads a group's stored state the first time it is asked for, then holds it in state.
export type FoldGroup = { phase: StretchPhase; tier: StretchTier; name: string };
export function useGroupFold() {
  const [held, setHeld] = useState<Record<string, boolean>>({});
  const closed = useCallback((g: FoldGroup) => held[groupKey(g.phase, g.tier, g.name)] ?? readGroupClosed(g.phase, g.tier, g.name), [held]);
  const set = useCallback((groups: readonly FoldGroup[], shut: boolean) => {
    groups.forEach(g => writeGroupClosed(g.phase, g.tier, g.name, shut));
    setHeld(h => ({ ...h, ...Object.fromEntries(groups.map(g => [groupKey(g.phase, g.tier, g.name), shut])) }));
  }, []);
  return { closed, set };
}
