import type { CatalogItem, EquipmentId } from '../../types.ts';
import type { PhaseChoice } from '../../store/types.ts';
import { useState, type FormEvent } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { PHASES } from '../../lib/data.js';
import { dayAddPhaseKeys } from '../../lib/cardioBoard.js';
import { shownNote } from '../../lib/exerciseNote.js';
import { findExIdIn } from '../../lib/exerciseLibrary.js';
import { useExIdsInUse } from '../../hooks/useExIdsInUse.js';
import { pickedChoice } from '../../lib/catalogExercise.js';
import Sheet from '../Sheet.jsx';
import ExerciseField from '../ExerciseField.jsx';

// Add an exercise to one day of the week on screen. Only this week gets it; the program doesn't change.
export default function DayAddSheet({ col }: { col: number }) {
  const cfg = useAppStore(s => s.cfg);
  const st = useAppStore.getState();
  const inUse = useExIdsInUse(cfg); // an in-use built-in picked from Yours still brings its default phase
  const [d, setD] = useState<{ name: string; nu: string; ne?: EquipmentId | ''; ph: PhaseChoice; note: string; nt?: boolean; cat?: CatalogItem | null }>({ name: '', nu: '', ph: 'strength', note: '' });
  const [err, setErr] = useState('');
  const up = (patch: Partial<typeof d>) => setD(x => ({ ...x, ...patch }));
  const submit = (e: FormEvent) => { e.preventDefault(); const msg = st.addExerciseToDay(col, { ...pickedChoice(cfg, d.name, d.cat), nu: d.nu.trim(), ne: d.ne, ph: d.ph, note: d.note }); if (msg) setErr(msg); };
  return (
    <Sheet as="form" noValidate onSubmit={submit}>
      <h2 className="cond">Add to Day {col}, this week</h2>
      <p className="note">For this week only. Your program doesn't change.</p>
      <ExerciseField cfg={cfg} id="day-ex" filters name={d.name} url={d.nu} eq={d.ne} onName={(name) => { const k = findExIdIn(cfg, name, inUse); const def = k && cfg.exPh && cfg.exPh[k]; up({ name, ...(def ? { ph: def } : d.ph === 'cardio' ? { ph: 'strength' as const } : {}), ...(d.nt ? {} : { note: k ? shownNote(cfg, k) : '' }) }); }} onUrl={(nu) => up({ nu })} onEq={(ne) => up({ ne: ne as EquipmentId | '' })} cat={d.cat} onCat={cat => up({ cat })} />
        <label className="field">Phase
          <select value={d.ph || ''} onChange={e => up({ ph: (e.target.value || null) as PhaseChoice })}>
            <option value="">None</option>
            {dayAddPhaseKeys(d.ph).map(p => <option key={p} value={p}>{PHASES[p].label}</option>)}
          </select>
        </label>
      <label className="field">Note (shown on every {d.name.trim() || 'this exercise'})<input maxLength={200} value={d.note} placeholder="Form cue, setup" onChange={e => up({ note: e.target.value, nt: true })} /></label>
      {err && <p className="note err" role="alert">{err}</p>}
      <div className="actions">
        <button type="button" className="btn" onClick={st.closeModal}>Cancel</button>
        <button type="submit" className="btn primary">Add</button>
      </div>
    </Sheet>
  );
}
