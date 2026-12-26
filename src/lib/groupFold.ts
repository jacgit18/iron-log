/* Whether a stretch group on the Stretches page is folded shut, remembered on this device only (browser storage, never synced; brief stretch-reference-list).
   One key per section, tier and group name (`ironlog:grpfold:<phase>:<tier>:<group>`), so the group is the same on every day while Every day and Occasional keep separate states (the starting list has Squatting and Standing in both). Open is the default and stores nothing; closed is stored as '1'.
   Nothing here throws: a browser that blocks storage, or a value that is not exactly '1', means open. A renamed group is a new name, so it starts open. */
import { PHASES } from './stretches.js';
import type { StretchPhase, StretchTier } from '../types.ts';

const PREFIX = 'ironlog:grpfold:';

/** The name with any lone surrogate replaced by U+FFFD: `encodeURIComponent` throws on one, and this runs during render. */
const wellFormed = (s: string) => s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');

/** The key a group is stored and held under in state. The name is encoded, so any character in it (a colon, a slash, an emoji, a broken surrogate) keeps the key whole and never throws. */
export const groupKey = (phase: StretchPhase, tier: StretchTier, group: string) => `${phase}:${tier}:${encodeURIComponent(wellFormed(group))}`;

/** A name made safe for an element id (ids that hold a space are read as two by aria-controls): every character but a letter, digit, underscore or hyphen becomes `_` and its code. */
export const groupDomId = (group: string) => group.replace(/[^A-Za-z0-9-]/g, c => `_${c.charCodeAt(0).toString(16)}`);

const valid = (phase: StretchPhase, tier: StretchTier, group: string) => PHASES.includes(phase) && (tier === 'primary' || tier === 'secondary') && typeof group === 'string' && group.length > 0;

/** Is this group shut? Anything unreadable counts as open. */
export function readGroupClosed(phase: StretchPhase, tier: StretchTier, group: string, storage?: Pick<Storage, 'getItem'>): boolean {
  if (!valid(phase, tier, group)) return false;
  try { return (storage ?? localStorage).getItem(PREFIX + groupKey(phase, tier, group)) === '1'; } catch { return false; /* storage blocked: open */ }
}

/** Remember the group as shut or open. */
export function writeGroupClosed(phase: StretchPhase, tier: StretchTier, group: string, closed: boolean, storage?: Pick<Storage, 'setItem' | 'removeItem'>): void {
  if (!valid(phase, tier, group)) return;
  try {
    const s = storage ?? localStorage;
    if (closed) s.setItem(PREFIX + groupKey(phase, tier, group), '1'); else s.removeItem(PREFIX + groupKey(phase, tier, group));
  } catch { /* storage blocked: the group stays as it is until the page is reloaded */ }
}

/** The header's visible count and its spoken words: "3" and " stretches" (one is " stretch"), so the accessible name starts with the visible text. */
export const groupCount = (n: number) => ({ count: String(n), word: n === 1 ? ' stretch' : ' stretches' });

/** The day header's button: shuts every group when any is open, opens them all when none is. `closed` says, per group key, whether it is shut. */
export function foldAllAction(keys: readonly string[], closed: (key: string) => boolean): { label: 'Collapse all' | 'Expand all'; close: boolean } | null {
  if (!keys.length) return null;
  const anyOpen = keys.some(k => !closed(k));
  return anyOpen ? { label: 'Collapse all', close: true } : { label: 'Expand all', close: false };
}
