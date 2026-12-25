import type { CatalogItem } from '../../types.ts';
import { useState, type FormEvent } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { useExIdsInUse } from '../../hooks/useExIdsInUse.js';
import { exInfo, findExId, EQUIPMENT } from '../../lib/data.js';
import { muscleList } from '../../lib/exerciseLibrary.js';
import { exerciseOptions } from '../../lib/exerciseOptions.js';
import { pickerKey, type PickerChoice } from '../../lib/picker.js';
import { GOAL_NOTE_MAX, GOAL_TITLE_MAX, linkedExercise } from '../../lib/todoGoals.js';
import Sheet from '../Sheet.jsx';
import ItemPicker from '../ItemPicker.jsx';
import '../progress/TodoGoals.css';

const catalogMeta = (c: CatalogItem) => [c.data.eq ? EQUIPMENT[c.data.eq] : '', c.data.muscles?.p?.length ? muscleList(c.data.muscles.p) : ''].filter(Boolean).join(' · ');

// Edit one to-do goal: title, note, target date and an exercise from the library or the catalog (a catalog pick joins the library on save, as the weight goal form does).
export default function TodoGoalSheet({ id }: { id: string }) {
  const cfg = useAppStore(s => s.cfg); const inUse = useExIdsInUse(cfg);
  const g = useAppStore(s => (s.cfg.goalList || []).find(x => x.id === id));
  const [d, setD] = useState(() => ({ t: g?.t || '', note: g?.note || '', by: g?.by || '' }));
  const startEx = g ? linkedExercise(cfg, g) : '';
  const [name, setName] = useState(startEx ? exInfo(cfg, startEx).n : '');
  const [pick, setPick] = useState<PickerChoice | null>(startEx ? { kind: 'mine', id: startEx } : null);
  const [err, setErr] = useState(''); const [sure, setSure] = useState(false);
  const st = useAppStore.getState();
  if (!g) return null;
  const onText = (v: string) => { setName(v); if (pick && pick.kind !== 'create' && pickerKey(v) !== pickerKey(pick.kind === 'catalog' ? pick.item.name : exInfo(cfg, pick.id).n)) setPick(null); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!d.t.trim()) { setErr('Type a title for the goal.'); return; } // before a catalog pick joins the library
    let ex = '';
    if (name.trim()) {
      if (pick?.kind === 'catalog') {
        const m = st.addCatalogExercise(pick.item); if (m && m !== 'Already in your library.') { setErr(m); return; }
        ex = pick.item.id;
      } else ex = (pick?.kind === 'mine' ? pick.id : '') || findExId(cfg, name) || '';
      if (!ex) { setErr('Pick an exercise from the list, or clear the field.'); return; }
    }
    const msg = st.saveTodoGoal({ id, ...d, ex });
    if (msg) setErr(msg);
  };
  return (
    <Sheet className="tgsheet">
      <h2 className="cond">Edit goal</h2>
      <form id="tg-form" noValidate onSubmit={submit}>
        <label className="field">Goal<input maxLength={GOAL_TITLE_MAX} value={d.t} onChange={e => setD({ ...d, t: e.target.value })} /></label>
        <label className="field">Note<textarea rows={3} maxLength={GOAL_NOTE_MAX} value={d.note} placeholder="Why, or a link" onChange={e => setD({ ...d, note: e.target.value })} /></label>
        <label className="field">Target date (optional)<input type="date" value={d.by} onChange={e => setD({ ...d, by: e.target.value })} /></label>
        <ItemPicker id="tgpick" label="Exercise (optional)" kind="exercise" value={name} mine={exerciseOptions(cfg, inUse)} catalogMeta={catalogMeta}
          placeholder="Type to search, e.g. Pull-up" onText={onText} onPick={c => { setPick(c); }} />
        {pick?.kind === 'catalog' && <p className="note">From the catalog. It will be added to your exercise library when you save.</p>}
        {err && <p className="note err" role="alert">{err}</p>}
      </form>
      <div className="actions">
        <button type="button" className={`btn${sure ? ' danger' : ''}`} onClick={() => { if (sure) { st.closeModal(); st.deleteTodoGoal(id); } else setSure(true); }}>{sure ? 'Tap again to delete' : 'Delete'}</button>
        <button type="button" className="btn" onClick={st.closeModal}>Cancel</button>
        <button type="submit" form="tg-form" className="btn primary">Save</button>
      </div>
    </Sheet>
  );
}
