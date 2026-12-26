import { useState } from 'react';
import type { StretchPhase } from '../../types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { DAY_NAMES, ymd } from '../../shared/dates.js';
import { PHASE_HEAD } from '../../lib/stretches.js';
import { mergedDay } from '../../lib/mergedDay.js';
import { foldAllAction, groupKey } from '../../lib/groupFold.js';
import ArmedButton from '../ArmedButton.jsx';
import Icon from '../Icon.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import { Row } from '../stretches/StretchRow.jsx';
import PhaseSection from '../stretches/PhaseSection.jsx';
import type { StretchSections } from './useStretchSections.js';
import './StretchDay.css';

// One half of a Board day's stretches (brief merged-board, part 1): Pre-workout above the workout cards, Post-workout below them. The list is for looking up and watching, so
// nothing here is ticked or counted; the groups fold (the same remembered state as the Stretches page) and the stretches follow the weekday, not the workout.
// `col` is the Board column (Day 1 is Sunday), `drawn` is the Board's own say-so for drawing a day yet (useMountedDays).
export default function StretchDay({ col, part, sx, wide, drawn }: { col: number; part: 'pre' | 'post'; sx: StretchSections; wide: boolean; drawn: boolean }) {
  const items = useAppStore(x => x.stretches);
  const week = useAppStore(x => x.strWeek);
  const wk = ymd(useAppStore(x => x.weekStart));
  const [arming, setArming] = useState<string | null>(null); // the added stretch whose Remove was pressed once
  const day = drawn ? mergedDay(items, week, col) : null;
  if (!day) return null;
  const { weekday: d, groups } = day;
  const phase: StretchPhase = part === 'pre' ? 'dynamic' : 'static';
  const head = PHASE_HEAD[phase];
  const s = useAppStore.getState();
  const shown = groups[phase];
  const foldAll = foldAllAction(shown.map(g => groupKey(g.phase, g.tier, g.name)), k => shown.some(g => groupKey(g.phase, g.tier, g.name) === k && sx.fold.closed(g)));
  const add = () => { if (!s.blocked()) s.openModal({ type: 'stretch', phase }); };
  return (
    <div className="strroot stretchday" data-part={part}>
      {part === 'pre' && (
        <>
          <RemovedNotice scope={`sday:${wk}:${d}`} />
          {day.extras.length > 0 && (
            <article className="card">
              <span className="tag">Added for this day</span>
              {day.extras.map(x => <Row key={x.id} d={d} s={s} id={x.id} n={x.n} url={x.url} note={x.note} removing={arming === x.id}
                extra={<ArmedButton className={`btn sm ${arming === x.id ? 'danger' : 'ghost'}`} aria-label={`Remove ${x.n} from ${DAY_NAMES[d]}`} label="Remove" armedLabel="Tap again to remove" onArmedChange={a => setArming(a ? x.id : null)} onConfirm={() => { setArming(null); s.removeStretchExtra(x.id); }} />} />)}
            </article>
          )}
        </>
      )}
      {day.sections && (
        <>
          <PhaseSection d={d} phase={phase} wide={wide} occOpen={!!sx.occOpen[`${phase}:${d}`]} onToggleOcc={() => sx.toggleOcc(phase, d)} closed={sx.fold.closed} toggle={sx.toggleGroup} />
          <div className="sday-end">
            <button type="button" className="btn sm ghost sday-add" id={`sday-add-${phase}-${d}`} aria-label={`Add stretch, ${head}, ${DAY_NAMES[d]}`} onClick={add}><Icon name="plus" />Add stretch</button>
            {foldAll && <button type="button" className="btn sm ghost sday-fold" id={`sday-fold-${phase}-${d}`} aria-label={`${foldAll.label}, ${head} groups`} onClick={() => sx.fold.set(shown, foldAll.close)}>{foldAll.label}</button>}
          </div>
        </>
      )}
    </div>
  );
}
