import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { cardioRowsOf, type CardioRowData } from '../../lib/cardioBoard.js';
import { ymd } from '../../shared/dates.js';

/** The cardio rows one Board day draws in one half (Pre-workout or Post-workout), from the shown week's cards (brief cardio-logging). `col` is the Board column. */
export function useCardioRows(col: number, part: 'pre' | 'post'): CardioRowData[] {
  const cfg = useAppStore(s => s.cfg); const week = useAppStore(s => s.week); const logs = useAppStore(s => s.logs);
  const programs = useAppStore(s => s.programs); const weekStart = useAppStore(s => s.weekStart);
  return useMemo(() => {
    const st = useAppStore.getState();
    return cardioRowsOf(cfg, week, logs, ymd(weekStart), st.activeSlots(), col, part);
  }, [cfg, week, logs, programs, weekStart, col, part]);
}
