import type { ReactNode } from 'react';
import type { Stretch, StretchPhase } from '../../types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { DAY_NAMES } from '../../shared/dates.js';
import { groupsOf, emptyPhaseNote, OCCASIONAL, PHASE_HEAD } from '../../lib/stretches.js';
import type { FoldGroup } from './useGroupFold.js';
import GroupCard from './GroupCard.jsx';
import OccasionalFold from './OccasionalFold.jsx';
import './Stretches.css';

// One half of a day: Pre-workout (Dynamic) or Post-workout (Static), a plain heading over its groups. Occasional sits at the foot
// (a closed fold on a phone, pills from 700 px). An empty section is one line, never hidden. `bar`: a phone's section bar (SectionBar.tsx) is the heading, so the body has none and the group is named by the bar. `closed` and `toggle` are the page's remembered group folds.
export default function PhaseSection({ d, phase, wide, bar, lead, occOpen, onToggleOcc, closed, toggle }: { d: number; phase: StretchPhase; wide: boolean; bar?: boolean; lead?: ReactNode; occOpen: boolean; onToggleOcc: () => void; closed: (g: FoldGroup) => boolean; toggle: (g: FoldGroup) => void }) {
  const items = useAppStore(x => x.stretches);
  const head = PHASE_HEAD[phase];
  const groups = groupsOf(items, 'primary', d, phase);
  const secondary = groupsOf(items, 'secondary', undefined, phase);
  const card = (g: { name: string; items: Stretch[] }, tier: 'primary' | 'secondary', pill?: string) =>
    <GroupCard key={g.name} d={d} name={g.name} items={g.items} tier={tier} phase={phase} pill={pill} closed={closed({ phase, tier, name: g.name })} onToggle={() => toggle({ phase, tier, name: g.name })} />;
  return (
    <div className="phsec" role="group" id={`sphase-${phase}-${d}`} aria-labelledby={`sphaseh-${phase}-${d}`}>
      {!bar && (
        <div className="phhead">
          <h4 id={`sphaseh-${phase}-${d}`} className="phname">{head}</h4>
        </div>
      )}
      {lead}
      {!bar && !groups.length && <p className="note phempty">{emptyPhaseNote(phase, DAY_NAMES[d])}</p>}
      {groups.map(g => card(g, 'primary'))}
      {secondary.length > 0 && (wide
        ? secondary.map(g => card(g, 'secondary', OCCASIONAL))
        : <OccasionalFold d={d} phase={phase} count={secondary.reduce((n, g) => n + g.items.length, 0)} open={occOpen} onToggle={onToggleOcc}>{secondary.map(g => card(g, 'secondary'))}</OccasionalFold>)}
    </div>
  );
}
