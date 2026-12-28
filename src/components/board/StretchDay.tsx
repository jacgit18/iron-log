import { useEffect, useState } from 'react';
import type { StretchPhase } from '../../types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { DAY_NAMES, ymd } from '../../shared/dates.js';
import { PHASE_HEAD, groupsOf } from '../../lib/stretches.js';
import { mergedDay, weekdayOfCol } from '../../lib/mergedDay.js';
import { foldAllAction, groupKey } from '../../lib/groupFold.js';
import { sectionOpen } from '../../lib/sectionFold.js';
import ArmedButton from '../ArmedButton.jsx';
import Icon from '../Icon.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import { Row } from '../stretches/StretchRow.jsx';
import PhaseSection from '../stretches/PhaseSection.jsx';
import SectionBar from '../stretches/SectionBar.jsx';
import CardioRow from './CardioRow.jsx';
import type { StretchSections } from './useStretchSections.js';
import { useCardioRows } from './useCardioRows.js';
import './StretchDay.css';

// A phone draws the Post-workout section one idle slice after the first paint: it sits below every workout card, so drawing it later moves nothing that is on screen
// (no layout shift); a short day (the block below it would be on screen and move) draws it at once, `long` says which, and the first screen's work stays what it was (Lighthouse mobile total blocking time). A wide screen draws it at once.
function useAfterIdle(wait: boolean): boolean {
  const [ready, setReady] = useState(!wait);
  useEffect(() => {
    if (!wait || ready) return;
    if (typeof requestIdleCallback === 'function') { const id = requestIdleCallback(() => setReady(true), { timeout: 1500 }); return () => cancelIdleCallback(id); }
    const id = setTimeout(() => setReady(true), 50);
    return () => clearTimeout(id);
  }, [wait, ready]);
  return ready;
}

// On a phone each half is a 44 px bar that opens to its groups (SectionBar.tsx, lib/sectionFold.ts).
// One half of a Board day's stretches (brief merged-board, part 1): Pre-workout above the workout cards, Post-workout below them. The list is for looking up and watching, so
// nothing here is ticked or counted; the groups fold (remembered on this device, lib/groupFold.ts) and the stretches follow the weekday, not the workout.
// `col` is the Board column (Day 1 is Sunday), `drawn` is the Board's own say-so for drawing a day yet (useMountedDays).
export default function StretchDay({ col, part, sx, wide, drawn, long }: { col: number; part: 'pre' | 'post'; sx: StretchSections; wide: boolean; drawn: boolean; long?: boolean }) {
  const items = useAppStore(x => x.stretches);
  const week = useAppStore(x => x.strWeek);
  const wk = ymd(useAppStore(x => x.weekStart));
  const [arming, setArming] = useState<string | null>(null); // the added stretch whose Remove was pressed once
  const later = useAfterIdle(part === 'post' && !wide && !!long); // false until the phone's idle slice
  const ready = drawn && (part === 'pre' || wide || later);
  const day = ready ? mergedDay(items, week, col) : null;
  const cardio = useCardioRows(col, part); // the day's cardio exercises that sit in this half (brief cardio-logging): thin tracked rows above the groups
  const rows = ready ? cardio : [];
  const d = weekdayOfCol(col);
  if (d === null || (!day && !rows.length) || (part === 'post' && !day?.sections && !rows.length)) return null; // nothing to show below the cards: no empty wrapper (it would add a stray gap)
  const phase: StretchPhase = part === 'pre' ? 'dynamic' : 'static';
  const head = PHASE_HEAD[phase];
  const s = useAppStore.getState();
  const shown = day?.groups[phase] ?? [];
  const sections = !!day?.sections || rows.length > 0; // a day with cardio and no stretches still draws its section: the row lives in it
  const lead = rows.length ? <>{rows.map(r => <CardioRow key={`${r.slotId}:${r.idx}`} row={r} />)}</> : undefined;
  const foldAll = foldAllAction(shown.map(g => groupKey(g.phase, g.tier, g.name)), k => shown.some(g => groupKey(g.phase, g.tier, g.name) === k && sx.fold.closed(g)));
  const bar = !wide; // a phone draws each section as a bar (brief stretch-phone-sections); a wide screen keeps the full section
  const count = [...groupsOf(items, 'primary', d, phase), ...groupsOf(items, 'secondary', undefined, phase)].reduce((n, g) => n + g.items.length, 0);
  const open = sectionOpen(sx.secChoice[phase], phase, count, rows.length > 0); // a section holding a cardio row is open whatever was chosen before
  const add = () => { if (!s.blocked()) s.openModal({ type: 'stretch', phase }); };
  return (
    <div className="strroot stretchday" data-part={part}>
      {part === 'pre' && (
        <>
          <RemovedNotice scope={`sday:${wk}:${d}`} />
          {day && day.extras.length > 0 && (
            <article className="card">
              <span className="tag">Added for this day</span>
              {day.extras.map(x => <Row key={x.id} d={d} s={s} id={x.id} n={x.n} url={x.url} note={x.note} removing={arming === x.id}
                extra={<ArmedButton className={`btn sm ${arming === x.id ? 'danger' : 'ghost'}`} aria-label={`Remove ${x.n} from ${DAY_NAMES[d]}`} label="Remove" armedLabel="Tap again to remove" onArmedChange={a => setArming(a ? x.id : null)} onConfirm={() => { setArming(null); s.removeStretchExtra(x.id); }} />} />)}
            </article>
          )}
        </>
      )}
      {sections && (bar ? (
        <>
          <SectionBar d={d} phase={phase} head={head} dayName={DAY_NAMES[d]} count={count} cardio={rows.length} open={open} onToggle={() => sx.setSection(phase, !open)} onAdd={add} />
          {open && (
            <>
              <PhaseSection d={d} phase={phase} wide={wide} bar lead={lead} occOpen={!!sx.occOpen[`${phase}:${d}`]} onToggleOcc={() => sx.toggleOcc(phase, d)} closed={sx.fold.closed} toggle={sx.toggleGroup} />
              {foldAll && <div className="sday-end"><button type="button" className="btn sm ghost sday-fold" id={`sday-fold-${phase}-${d}`} aria-label={`${foldAll.label}, ${head} groups`} onClick={() => sx.fold.set(shown, foldAll.close)}>{foldAll.label}</button></div>}
            </>
          )}
        </>
      ) : (
        <>
          <PhaseSection d={d} phase={phase} wide={wide} lead={lead} occOpen={!!sx.occOpen[`${phase}:${d}`]} onToggleOcc={() => sx.toggleOcc(phase, d)} closed={sx.fold.closed} toggle={sx.toggleGroup} />
          <div className="sday-end">
            <button type="button" className="btn sm ghost sday-add" id={`sday-add-${phase}-${d}`} aria-label={`Add stretch, ${head}, ${DAY_NAMES[d]}`} onClick={add}><Icon name="plus" />Add stretch</button>
            {foldAll && <button type="button" className="btn sm ghost sday-fold" id={`sday-fold-${phase}-${d}`} aria-label={`${foldAll.label}, ${head} groups`} onClick={() => sx.fold.set(shown, foldAll.close)}>{foldAll.label}</button>}
          </div>
        </>
      ))}
    </div>
  );
}
