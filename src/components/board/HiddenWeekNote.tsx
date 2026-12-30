import { hiddenWeekLine, hiddenWeekState } from '../../lib/hiddenWeekState.js';
import { useAppStore } from '../../store/useAppStore.js';
import './HiddenWeekNote.css';

// Brief mode-change-notice (ADR 190): one text line under the week card while this week holds ticks, skips, moves or phase picks that
// belong to the program not showing (a Program mode change or the A / B switch swapped it). Derived from the week, so it covers any
// cause, goes when those cards show again and on another week, and writes nothing. A week that is over shows what it ran: no line.
export default function HiddenWeekNote() {
  const cfg = useAppStore(s => s.cfg);
  const week = useAppStore(s => s.week);
  const programs = useAppStore(s => s.programs);
  useAppStore(s => s.weekStart);
  const st = useAppStore.getState();
  if (st.shownFromRecord()) return null;
  const text = hiddenWeekLine(cfg, hiddenWeekState(week, st.activeProgram(), st.activeProgKey(), programs, st.weekKey()));
  if (!text) return null;
  return <div className="notice hiddenwk" role="status" aria-label="Hidden ticks and moves">{text}</div>;
}
