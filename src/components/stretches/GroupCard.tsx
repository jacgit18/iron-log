import type { Stretch, StretchPhase, StretchTier } from '../../types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { isStretchDone, tierLabel, WARM_GROUP } from '../../lib/stretches.js';
import { useSwipeCard } from '../board/useSwipeCard.js';
import { Row } from './StretchRow.jsx';
import './Stretches.css';

export default function GroupCard({ d, name, items, tier, phase, pill }: { d: number; name: string; items: Stretch[]; tier: StretchTier; phase: StretchPhase; pill?: string }) {
  const s = useAppStore.getState();
  const week = useAppStore(x => x.strWeek);
  const warm = tier === 'primary' && name === WARM_GROUP; // the Warm-up group, a stretch group like the others (ADR 165) with an Add button that starts a stretch in it
  const ids = items.map((i) => i.id); const all = ids.every((id) => isStretchDone(week, d, id)); const nDone = ids.filter(id => isStretchDone(week, d, id)).length;
  // Swipe right ticks the whole group, either way puts a done group back: the group's tick-all button's own action. No skip: that is per day.
  const sw = useSwipeCard({ state: all ? 'done' : 'open', canDone: true, canSkip: false, act: a => s.setStretchesDone(d, ids, a === 'done') });
  return (
    <article className={`card${warm ? ' warmgrp' : ''}${all ? ' done' : ''}${sw.className}`} aria-label={warm ? name : `${name}, ${tierLabel(tier)}`} {...sw.data} style={sw.style} {...sw.props}>
      <div className="row1 grphead">
        <span className="tag">{name}</span>
        {pill && <span className="occpill">{pill}</span>}
        {warm && <button type="button" className="btn sm ghost warmaddbtn" id={`warmadd-${phase}-${d}`} onClick={() => s.openModal({ type: 'stretch', group: WARM_GROUP, phase })}>Add</button>}
        {/* The count is also the group's tick-all button (no second tick box beside the name): pressed when every stretch in it is done. */}
        <button type="button" className="btn sm ghost grpall" id={`sgrp-${d}-${tier}-${phase}-${name}`} aria-pressed={all} aria-label={`${nDone}/${ids.length} of ${name} done`} aria-describedby={`sgrph-${d}-${tier}-${phase}-${name}`} onClick={() => s.setStretchesDone(d, ids, !all)}>
          <span className="count" aria-hidden="true">{nDone}/{ids.length}</span>
        </button>
        <span className="vh" id={`sgrph-${d}-${tier}-${phase}-${name}`}>Press to tick or clear the whole group</span>
      </div>
      {items.map((i) => <Row key={i.id} d={d} s={s} id={i.id} n={i.n} url={i.url} note={i.note} steps={i} onEdit={() => s.openModal({ type: 'stretch', id: i.id })} />)}
    </article>
  );
}
