import { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import './ModeSelect.css';

const MODES = [[1, 'Fixed'], [2, 'Monthly'], [3, 'Semi-annual'], [4, 'Quarterly']];

// The Program mode menu. A phone draws it as one line between the week row and the day tabs of the Board's week card (`caption`, Board.tsx, WeekDayCard.css); a wide screen draws it inside the week card (Board.tsx, WeekSection.css).
export default function ModeSelect({ caption = false }: { caption?: boolean }) {
  const mode = useAppStore(s => s.cfg.mode);
  const setMode = useAppStore(s => s.setMode);
  const [pointer, setPointer] = useState(false); // the menu was focused by a mouse or touch press (until it loses focus): no focus ring (ModeSelect.css)
  const sel = { 'aria-label': 'Program mode', value: mode, 'data-pointer': pointer ? '' : undefined, onBlur: () => setPointer(false), onChange: (e: React.ChangeEvent<HTMLSelectElement>) => setMode(Number(e.target.value) as 1 | 2 | 3 | 4) };
  const press = { onPointerDown: () => setPointer(true) }; // on the label too: a tap on its text focuses the menu without a press on the menu itself
  if (caption) return ( // the phone: one line under the week row, above the day tabs (WeekDayCard `caption`)
    <label className="modecap" htmlFor="board-mode" {...press}>
      <span>Program mode</span>
      <select id="board-mode" {...sel}>
        {MODES.map(([m, t]) => <option key={m} value={m}>{t}</option>)}
      </select>
    </label>
  );
  return (
    <label className="seg modesel" htmlFor="board-mode" {...press}>
      <span className="modelab">Mode</span>
      <select id="board-mode" {...sel}>
        {MODES.map(([m, t]) => <option key={m} value={m}>{t}</option>)}
      </select>
    </label>
  );
}
