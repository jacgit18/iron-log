import type { CatalogItem } from '../../types.ts';
import { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { exInfo, EQUIPMENT } from '../../lib/data.js';
import { muscleList } from '../../lib/exerciseLibrary.js';
import { exerciseOptions } from '../../lib/exerciseOptions.js';
import { goalExercises, splitGoalRows } from '../../lib/goalRows.js';
import { liftGoalsOf } from '../../lib/liftGoal.js';
import { pickerKey, type PickerChoice } from '../../lib/picker.js';
import { DEFAULT_WEIGHT_GOAL_SORT, sortWeightGoalRows, WEIGHT_GOAL_SORTS, type GoalProgress } from '../../lib/goalSort.js';
import { liftGoalsStatus } from '../../lib/liftGoal.js';
import { useToday } from '../../store/useToday.js';
import { useSortChoice } from '../useSortChoice.js';
import SortControl from '../SortControl.jsx';
import { useExIdsInUse } from '../../hooks/useExIdsInUse.js';
import ItemPicker from '../ItemPicker.jsx';
import { GoalForm } from './LiftGoal.jsx';
import GoalRow from './GoalRow.jsx';
import { useFiltered } from './useFiltered.js';
import './GoalsPanel.css';

const catalogMeta = (c: CatalogItem) => [c.data.eq ? EQUIPMENT[c.data.eq] : '', c.data.muscles?.p?.length ? muscleList(c.data.muscles.p) : ''].filter(Boolean).join(' · ');

// "Set a goal" for any exercise: pick one from your library or the catalog, then the goal form. A catalog pick joins your library when the goal is saved.
function NewGoal({ onDone }: { onDone: (savedId?: string) => void }) {
  const cfg = useAppStore(s => s.cfg);
  const inUse = useExIdsInUse(cfg);
  const [name, setName] = useState('');
  const [pick, setPick] = useState<PickerChoice | null>(null);
  const [err, setErr] = useState('');
  const exId = pick?.kind === 'mine' ? pick.id : null;
  const prepare = () => {
    if (pick?.kind === 'catalog') { const err = useAppStore.getState().addCatalogExercise(pick.item); if (err && err !== 'Already in your library.') { setErr(err); return null; } setErr(''); return pick.item.id; }
    return exId;
  };
  const onText = (v: string) => { setName(v); if (pick && pickerKey(v) !== pickerKey(pick.kind === 'catalog' ? pick.item.name : exInfo(cfg, exId as string).n)) setPick(null); };
  const chosen = pick && pick.kind !== 'create' ? pick : null;
  const goalId = chosen ? (chosen.kind === 'catalog' ? chosen.item.id : (chosen.id)) : '';
  const taken = goalId ? liftGoalsOf(cfg, goalId).map(([k]) => k) : [];
  return (
    <div className="newgoal">
      <ItemPicker id="goalpick" label="Exercise" kind="exercise" value={name} mine={exerciseOptions(cfg, inUse)} catalogMeta={catalogMeta}
        placeholder="Type to search, e.g. Barbell Curl" onText={onText} onPick={setPick} autoFocus />
      {chosen?.kind === 'catalog' && <p className="note">From the catalog. It will be added to your exercise library when you save.</p>}
      {err && <p className="note" role="alert">{err}</p>}
      {chosen && <GoalForm key={goalId} exId={goalId} prepare={prepare} taken={taken} tags={chosen.kind === 'catalog' ? chosen.item.data.muscles : undefined} onDone={() => onDone(goalId)} />}
      {!chosen && <div className="actions"><button type="button" className="btn sm" onClick={() => onDone()}>Cancel</button></div>}
    </div>
  );
}

// Every exercise with a weight goal, logged or not, and a way to set one on any exercise. The goal itself is the same one the exercise's detail sheet edits.
export default function GoalsPanel({ byMuscle = false }: { byMuscle?: boolean }) {
  const cfg = useAppStore(s => s.cfg);
  const [adding, setAdding] = useState(false);
  const logs = useAppStore(s => s.logs); const body = useAppStore(s => s.body); const today = useToday(s => s.today);
  const [sort, setSort] = useSortChoice('goals-weight', WEIGHT_GOAL_SORTS, DEFAULT_WEIGHT_GOAL_SORT);
  const all = goalExercises(cfg);
  const kept = useFiltered(all.map(r => r.id)); // the muscle picked on the map, when this panel sits under it (Progress on one page)
  const rows = byMuscle ? all.filter(r => kept.includes(r.id)) : all;
  // A row whose last goal was just removed stays until you leave the screen, so its Undo notice has somewhere to show.
  const [seen, setSeen] = useState<string[]>([]); const [seenKey, setSeenKey] = useState('');
  const key = rows.map(r => r.id).join('|');
  if (key !== seenKey) { setSeenKey(key); setSeen(s => [...new Set([...s, ...rows.map(r => r.id)])]); }
  const shown = [...new Map([...rows, ...seen.map(id => ({ id, name: exInfo(cfg, id).n }))].map(r => [r.id, r])).values()].filter(r => !byMuscle || kept.includes(r.id) || !all.some(a => a.id === r.id));
  // Each row's goal statuses, worked out once per render and shared by the sort, the split and the row.
  const statuses = new Map(shown.map(r => [r.id, liftGoalsStatus(cfg, r.id, logs[r.id] || [], today, undefined, body)]));
  const statusOf = (id: string) => statuses.get(id) ?? [];
  const progressOf = (id: string): GoalProgress => {
    const gs = statusOf(id);
    if (!gs.length) return null;
    const open = gs.filter(g => !g.reached);
    return open.length ? { pct: Math.max(...open.map(g => g.pct)), reached: false } : { pct: 100, reached: true };
  };
  const ordered = sortWeightGoalRows(shown, sort, progressOf);
  const split = splitGoalRows(ordered, statusOf);
  // A row you opened stays in the list it was in until you leave the screen, so a goal removed from it (which could move it between the open list and the Reached fold) keeps its Undo notice.
  const [opened, setOpened] = useState<string[]>([]); // rows tapped open; a goal just saved opens its row
  const [pinned, setPinned] = useState<Record<string, 'open' | 'reached'>>({});
  const [foldOpen, setFoldOpen] = useState(false);
  const natural = (id: string): 'open' | 'reached' => (split.reached.some(r => r.id === id) ? 'reached' : 'open');
  const placeOf = (id: string) => pinned[id] ?? natural(id);
  const openRows = ordered.filter(r => placeOf(r.id) === 'open');
  const reachedRows = ordered.filter(r => placeOf(r.id) === 'reached');
  const pin = (id: string) => setPinned(p => (p[id] ? p : { ...p, [id]: natural(id) }));
  const toggle = (id: string) => { pin(id); setOpened(o => (o.includes(id) ? o.filter(x => x !== id) : [...o, id])); };
  const row = (r: { id: string; name: string }) => <GoalRow key={r.id} id={r.id} name={r.name} goals={statusOf(r.id)} open={opened.includes(r.id)} onToggle={() => toggle(r.id)} />;
  // A goal just saved opens its row (and the Reached fold, when the new goal is already met). Cancel, which adds nothing, opens nothing.
  const saved = (id?: string) => {
    setAdding(false);
    if (!id) return;
    const st = useAppStore.getState();
    if (liftGoalsOf(st.cfg, id).length <= liftGoalsOf(cfg, id).length) return;
    const gs = liftGoalsStatus(st.cfg, id, st.logs[id] || [], today, undefined, st.body);
    if (gs.length && gs.every(g => g.reached)) setFoldOpen(true);
    setPinned(p => ({ ...p, [id]: gs.length && gs.every(g => g.reached) ? 'reached' : 'open' }));
    setOpened(o => (o.includes(id) ? o : [...o, id]));
  };
  return (
    <section className="panel goalspanel" aria-labelledby="goals-h">
      <div className="goalshead">
        <h2 id="goals-h">Weight goals</h2>
        {!adding && <button type="button" className="btn sm" onClick={() => setAdding(true)}>New exercise goal</button>}
      </div>
      {byMuscle && !rows.length && !shown.length && all.length > 0 && <p className="note">No goals on exercises for this muscle.</p>}
      {!rows.length && !shown.length && !adding && !(byMuscle && all.length) && <p className="note">The most weight you want to lift on an exercise, in one phase or any. Tap New exercise goal to set one on any exercise, even one you have not logged yet.</p>}
      {shown.length > 1 && <div className="inline"><SortControl options={WEIGHT_GOAL_SORTS} value={sort} onChange={setSort} /></div>}
      {!openRows.length && reachedRows.length > 0 && <p className="note">Nothing open. All goals reached.</p>}
      {openRows.map(row)}
      {reachedRows.length > 0 && (
        <details className="gr-fold" open={foldOpen} onToggle={e => setFoldOpen(e.currentTarget.open)}>
          <summary>Reached ({reachedRows.length})</summary>
          {reachedRows.map(row)}
        </details>
      )}
      {adding && <NewGoal onDone={saved} />}
    </section>
  );
}
