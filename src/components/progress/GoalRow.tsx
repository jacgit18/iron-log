import type { LiftGoalStatus } from '../../lib/goalRows.js';
import { goalPhaseLabel } from '../../lib/liftGoal.js';
import { headlineGoal } from '../../lib/goalRows.js';
import { fmtLb } from '../../lib/body.js';
import Icon from '../Icon.jsx';
import LiftGoal from './LiftGoal.jsx';

// One exercise in the Weight goals panel: a thin row (name, its nearest open goal, a bar, your best now), and under it, once tapped, the whole goal editor.
// The editor stays mounted while closed (hidden) so a goal removed from it keeps its Undo notice.
export default function GoalRow({ id, name, goals, open, onToggle }: { id: string; name: string; goals: readonly LiftGoalStatus[]; open: boolean; onToggle: () => void }) {
  const head = headlineGoal(goals);
  const body = `goalbody-${id}`;
  // The editor sits at the same place whether or not a goal is left: remounting it would drop the Undo notice of a goal just removed.
  const shown = !head || open;
  return (
    <div className="goalrow">
      {head && (
        <button type="button" className="gr-head" aria-expanded={open} aria-controls={body} onClick={onToggle}>
          <span className="gr-name">{name}</span>
          <span className="gr-sub">{goalPhaseLabel(head.goal.key)} {fmtLb(head.goal.target)} lb{head.reached ? ', reached' : ` · ${head.goal.pct}%`} · {goals.length} {goals.length === 1 ? 'goal' : 'goals'}</span>
          <span className="gr-bar" aria-hidden="true"><i style={{ width: `${head.goal.pct}%` }} /></span>
          <span className="gr-now">{head.goal.now != null ? `${fmtLb(head.goal.now)} lb` : 'no log'}</span>
          <span className={`gr-chev${open ? ' open' : ''}`}><Icon name="chevron-down" /></span>
        </button>
      )}
      <div className="gr-body" id={body} hidden={!shown}><LiftGoal exId={id} bare /></div>
    </div>
  );
}
