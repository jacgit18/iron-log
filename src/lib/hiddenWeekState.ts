import { progName, weekSlotsAll } from './logic.js';
import type { Cfg, ProgKey, Program, Week } from '../types.ts';

// Brief mode-change-notice: a week's ticks, skips, moves and phase picks are stored under the card ids of the program that was
// showing. When a Program mode change (or the A / B switch) makes the week show the other program, they stay in the week document
// but no shown card owns them, so the Board draws nothing ticked or moved. Nothing here writes to the week; it only reads it.

type WeekIn = Partial<Pick<Week, 'done' | 'skipped' | 'moved' | 'ph'>> & { split?: unknown; extra?: unknown };

export interface HiddenWeekState {
  /** The program that owns the hidden state (the one the week is not showing). */
  prog: ProgKey;
  /** How many of its cards the week holds a tick, skip, move or phase pick for. */
  cards: number;
}

// The card id a stored key belongs to: a tick is `<id>` or `<id>#<item>`, a phase pick is `<id>:<item>`.
const cardOf = (key: string) => key.split(/[#:]/)[0];
const keysOf = (w: WeekIn): string[] => [w.done, w.skipped, w.moved, w.ph].flatMap(m => (m ? Object.keys(m) : []));
const idsOf = (p: Program, w: WeekIn, key: string) => new Set(weekSlotsAll(p, w as Week, key).map(s => s.id));

/**
 * The stored state of week `w` that no card of `shown` owns, and which of the other programs owns it. A card that no program has
 * any more (one removed in the Program editor) is not "the other program": it does not count, and gives no result on its own.
 * `shownKey` is the program the week shows; `key` is the week's date (cards that start later are not in the week yet).
 */
export function hiddenWeekState(w: WeekIn, shown: Program, shownKey: ProgKey, programs: Record<string, Program>, key: string): HiddenWeekState | null {
  const mine = idsOf(shown, w, key);
  const loose = new Set(keysOf(w).map(cardOf).filter(id => !mine.has(id)));
  if (!loose.size) return null;
  let best: HiddenWeekState | null = null;
  for (const [k, p] of Object.entries(programs)) {
    if (k === shownKey || p === shown || (k !== 'A' && k !== 'B')) continue;
    const theirs = idsOf(p, w, key);
    const cards = [...loose].filter(id => theirs.has(id)).length;
    if (cards > 0 && (!best || cards > best.cards)) best = { prog: k, cards };
  }
  return best;
}

/** The line under the week card, or '' when nothing is hidden. */
export function hiddenWeekLine(cfg: Cfg, h: HiddenWeekState | null): string {
  return h ? `This week has ticks and moves from ${progName(cfg, h.prog)}, which is not showing. Change Program mode to show them.` : '';
}

/** The Undo notice after a change that swapped the shown program from `from` to `to` (`how` names what changed). The notice draws `verb` bold, then `text` and a full stop. */
export function modeChangeNotice(cfg: Cfg, how: 'mode' | 'week', from: ProgKey, to: ProgKey): { verb: string; text: string } {
  return { verb: how === 'mode' ? 'Program mode changed.' : 'Program changed for this week.', text: `This week now shows ${progName(cfg, to)}; ticks and moves made on ${progName(cfg, from)} are hidden` };
}
