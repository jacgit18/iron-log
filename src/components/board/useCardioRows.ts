import { useAppStore } from '../../store/useAppStore.js';
import { cardioRowsOf, type CardioRowData } from '../../lib/cardioBoard.js';
import { ymd } from '../../shared/dates.js';

/** The cardio rows one Board day draws in one half (Pre-workout or Post-workout), from the shown week's cards (brief cardio-logging). `col` is the Board column.
 *  Subscribes to what the rows read (config, week, logs, programs, the week shown) so a tick, a log or a program edit redraws them; the work is a walk over one day's cards. */
export function useCardioRows(col: number, part: 'pre' | 'post'): CardioRowData[] {
  const cfg = useAppStore(s => s.cfg); const week = useAppStore(s => s.week); const logs = useAppStore(s => s.logs);
  useAppStore(s => s.programs);
  const weekStart = useAppStore(s => s.weekStart);
  return cardioRowsOf(cfg, week, logs, ymd(weekStart), useAppStore.getState().activeSlots(), col, part);
}
