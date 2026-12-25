import { useState, type FormEvent } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import { exInfo } from '../../lib/data.js';
import { fmtShort, parseDate, ymd } from '../../shared/dates.js';
import { atGoalCap, doneGoals, goalCounts, goalStepLine, GOAL_MAX, GOAL_TITLE_MAX, inIdeas, isOverdue, linkedExercise, noteParts, openGoals } from '../../lib/todoGoals.js';
import type { TodoGoal } from '../../types.ts';
import Icon from '../Icon.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import GoalsPanel from './GoalsPanel.jsx';
import './TodoGoals.css';

const shortDate = (s: string) => fmtShort(parseDate(s));

function Note({ text }: { text: string }) {
  return <p className="tg-note">{noteParts(text).map((b, i) => (b.url ? <a key={i} href={b.url} target="_blank" rel="noopener noreferrer">{b.text}</a> : <span key={i}>{b.text}</span>))}</p>;
}

function Row({ g, today }: { g: TodoGoal; today: string }) {
  const cfg = useAppStore(s => s.cfg); const ideas = useAppStore(s => s.experiments);
  const st = useAppStore.getState();
  const ex = linkedExercise(cfg, g); const step = goalStepLine(cfg, g);
  const done = !!g.done;
  return (
    <li className={`tg-row${done ? ' done' : ''}`}>
      <button type="button" className="tg-tick" role="checkbox" aria-checked={done} aria-label={g.t} onClick={() => st.toggleTodoGoal(g.id)}>{done && <Icon name="check" />}</button>
      <div className="tg-body">
        <div className="tg-title">{g.t}</div>
        <div className="tg-chips">
          {done && <span className="tg-chip">Done {shortDate(g.done!)}</span>}
          {g.by && !done && <span className="tg-chip">By {shortDate(g.by)}</span>}
          {isOverdue(g, today) && <span className="tg-chip warn">Overdue</span>}
          {ex && <span className="tg-chip">{exInfo(cfg, ex).n}</span>}
          {ex && inIdeas(cfg, g, ideas) && <span className="tg-chip ok">In Ideas to try</span>}
        </div>
        {step && <p className="tg-step note">{step.caption} · <b>{step.name}</b></p>}
        {g.note && <Note text={g.note} />}
        <div className="tg-actions">
          {ex && !inIdeas(cfg, g, ideas) && !done && <button type="button" className="btn sm" onClick={() => st.addTodoGoalToIdeas(g.id)}>Add to Ideas to try</button>}
          <button type="button" className="btn sm" aria-label={`Edit: ${g.t}`} onClick={() => st.openModal({ type: 'todogoal', id: g.id })}>Edit</button>
        </div>
      </div>
    </li>
  );
}

// The to-do goals: things a weight cannot track (brief todo-goals). Stored in cfg.goalList.
export function TodoGoalsPanel() {
  const list = useAppStore(s => s.cfg.goalList) || [];
  const today = ymd(useToday(s => s.today));
  const [title, setTitle] = useState(''); const [err, setErr] = useState('');
  const open = openGoals(list); const done = doneGoals(list); const n = goalCounts(list);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const msg = useAppStore.getState().addTodoGoal(title);
    if (msg) setErr(msg); else { setErr(''); setTitle(''); }
  };
  return (
    <section className="panel todogoals" aria-labelledby="tg-h">
      <h2 id="tg-h">To-do goals</h2>
      <form className="tg-add" onSubmit={submit} noValidate>
        <label className="sr" htmlFor="tg-new">New goal</label>
        <input id="tg-new" value={title} maxLength={GOAL_TITLE_MAX} placeholder="Add a goal" disabled={atGoalCap(list)} onChange={e => { setTitle(e.target.value); setErr(''); }} />
        <button type="submit" className="btn primary" disabled={atGoalCap(list)}>Add</button>
      </form>
      {atGoalCap(list) && <p className="note">You have {GOAL_MAX} goals, the most the list holds. Delete or finish one to add more.</p>}
      {err && <p className="note err" role="alert">{err}</p>}
      <RemovedNotice scope="todogoal" />
      {!list.length && <p className="note">Things a weight cannot track: learn a strict pull-up, try an exercise, add something to your routine. Type a goal above and press Enter.</p>}
      {list.length > 0 && !open.length && <p className="note">Nothing open. Add a goal above.</p>}
      {open.length > 0 && <ul className="tg-list">{open.map(g => <Row key={g.id} g={g} today={today} />)}</ul>}
      {done.length > 0 && (
        <details className="tg-done">
          <summary>Done ({n.done})</summary>
          <ul className="tg-list">{done.map(g => <Row key={g.id} g={g} today={today} />)}</ul>
        </details>
      )}
    </section>
  );
}

// The Weight goals panel and the To-do goals panel: two columns from 1000 px, one at a time behind a switch below that.
export default function GoalsArea({ byMuscle = false }: { byMuscle?: boolean }) {
  const count = useAppStore(s => goalCounts(s.cfg.goalList || []).open);
  const [tab, setTab] = useState<'weight' | 'todo'>('weight');
  return (
    <div className={`goalsarea on-${tab}`}>
      <div className="seg tg-switch" role="group" aria-label="Goal type">
        <button type="button" className={tab === 'weight' ? 'on' : ''} aria-pressed={tab === 'weight'} onClick={() => { useAppStore.getState().dismissRemoved('todogoal'); setTab('weight'); }}>Weight goals</button>
        <button type="button" className={tab === 'todo' ? 'on' : ''} aria-pressed={tab === 'todo'} onClick={() => { useAppStore.getState().dismissRemoved('todogoal'); setTab('todo'); }}>To-do goals · {count}</button>
      </div>
      <div className="ga-weight"><GoalsPanel byMuscle={byMuscle} /></div>
      <div className="ga-todo"><TodoGoalsPanel /></div>
    </div>
  );
}
