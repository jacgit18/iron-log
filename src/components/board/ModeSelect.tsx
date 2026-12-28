import { useAppStore } from '../../store/useAppStore.js';

const MODES = [[1, 'Mode 1 · A only'], [2, 'Mode 2 · monthly'], [3, 'Mode 3 · 6 months']];

// The Program mode menu. A phone draws it as the thin line between the week row and the day tabs of the Board's week card (`caption`, Board.tsx, WeekDayCard.css); a wide screen draws it inside the week card (Board.tsx, WeekSection.css).
export default function ModeSelect({ caption = false }: { caption?: boolean }) {
  const mode = useAppStore(s => s.cfg.mode);
  const setMode = useAppStore(s => s.setMode);
  if (caption) return ( // the phone: one thin line between the week row and the day tabs (WeekDayCard `caption`)
    <label className="modecap" htmlFor="board-mode">
      <span>Program mode</span>
      <select id="board-mode" aria-label="Program mode" value={mode} onChange={e => setMode(Number(e.target.value) as 1 | 2 | 3)}>
        {MODES.map(([m, t]) => <option key={m} value={m}>{t}</option>)}
      </select>
    </label>
  );
  return (
    <label className="seg modesel" htmlFor="board-mode">
      <span className="sr">Mode</span>
      <select id="board-mode" aria-label="Program mode" value={mode} onChange={e => setMode(Number(e.target.value) as 1 | 2 | 3)}>
        {MODES.map(([m, t]) => <option key={m} value={m}>{t}</option>)}
      </select>
    </label>
  );
}
