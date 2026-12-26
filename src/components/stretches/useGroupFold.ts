import { useCallback, useState } from 'react';
import type { StretchPhase } from '../../types.ts';
import { groupKey, readGroupClosed, writeGroupClosed } from '../../lib/groupFold.js';

// The shut groups of the Stretches page, remembered on this device (lib/groupFold.ts). Reads a group's stored state the first time it is asked for, then holds it in state.
export function useGroupFold() {
  const [held, setHeld] = useState<Record<string, boolean>>({});
  const closed = useCallback((phase: StretchPhase, name: string) => held[groupKey(phase, name)] ?? readGroupClosed(phase, name), [held]);
  const set = useCallback((groups: readonly { phase: StretchPhase; name: string }[], shut: boolean) => {
    groups.forEach(g => writeGroupClosed(g.phase, g.name, shut));
    setHeld(h => ({ ...h, ...Object.fromEntries(groups.map(g => [groupKey(g.phase, g.name), shut])) }));
  }, []);
  return { closed, set };
}
