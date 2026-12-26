import type { StretchPhase } from '../../types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { DAY_NAMES } from '../../shared/dates.js';
import { groupsOf, emptyPhaseNote, phaseTally, OCCASIONAL, PHASE_HEAD } from '../../lib/stretches.js';
import GroupCard from './GroupCard.jsx';
import OccasionalFold from './OccasionalFold.jsx';
import './Stretches.css';

// One half of a day: Pre-workout (Dynamic) or Post-workout (Static). Its header carries the section's own count, which also ticks the section; Occasional sits at the foot
// (a closed fold on a phone, pills from 700 px). An empty section is one line, never hidden.
export default function PhaseSection({ d, phase, wide, occOpen, onToggleOcc }: { d: number; phase: StretchPhase; wide: boolean; occOpen: boolean; onToggleOcc: () => void }) {
  const s = useAppStore.getState();
  const items = useAppStore(x => x.stretches);
  const week = useAppStore(x => x.strWeek);
  const head = PHASE_HEAD[phase];
  const t = phaseTally(items, week, d, phase);
  const groups = groupsOf(items, 'primary', d, phase);
  const secondary = groupsOf(items, 'secondary', undefined, phase);
  return (
    <div className="phsec" role="group" id={`sphase-${phase}-${d}`} aria-labelledby={`sphaseh-${phase}-${d}`}>
      <div className="phhead">
        <h4 id={`sphaseh-${phase}-${d}`} className="phname">{head}</h4>
        {t.total > 0 && (
          <button type="button" className="btn sm ghost grpall" id={`sphall-${phase}-${d}`} aria-pressed={t.all} aria-label={`${t.done}/${t.total} of ${head.toLowerCase()} done`} onClick={() => s.setStretchesDone(d, t.ids, !t.all)}>
            <span className="count" aria-hidden="true">{t.done}/{t.total}</span>
          </button>
        )}
      </div>
      {!groups.length && <p className="note phempty">{emptyPhaseNote(phase, DAY_NAMES[d])}</p>}
      {groups.map(g => <GroupCard key={g.name} d={d} name={g.name} items={g.items} tier="primary" phase={phase} />)}
      {secondary.length > 0 && (wide
        ? secondary.map(g => <GroupCard key={g.name} d={d} name={g.name} items={g.items} tier="secondary" phase={phase} pill={OCCASIONAL} />)
        : <OccasionalFold d={d} phase={phase} open={occOpen} onToggle={onToggleOcc}>{secondary.map(g => <GroupCard key={g.name} d={d} name={g.name} items={g.items} tier="secondary" phase={phase} />)}</OccasionalFold>)}
    </div>
  );
}
