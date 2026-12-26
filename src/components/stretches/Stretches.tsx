import type { StretchPhase } from '../../types.ts';
import { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import { weekStartOf, ymd, addDays, fmtShort, DAY_NAMES } from '../../shared/dates.js';
import { extrasOn, groupsOf, onDay, PHASES, DAYS7 } from '../../lib/stretches.js';
import { motionOK } from '../../lib/motion.js';
import { occKey, readOccOpen, writeOccOpen } from '../../lib/occFoldOpen.js';
import { foldAllAction, groupKey } from '../../lib/groupFold.js';
import { showThisWeek, stretchTabs } from '../../lib/stretchTabs.js';
import { useMountedDays } from '../board/useMountedDays.js';
import { useWide } from '../board/useWide.js';
import ArmedButton from '../ArmedButton.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import WeekDayCard from '../WeekDayCard.js';
import { Row } from './StretchRow.jsx';
import PhaseSection from './PhaseSection.jsx';
import StretchExperiments from './StretchExperiments.jsx';
import StretchFirstRun from './StretchFirstRun.jsx';
import { useGroupFold, type FoldGroup } from './useGroupFold.js';
import './Stretches.css';
import '../board/Experiments.css';

export default function Stretches() {
  const items = useAppStore(x => x.stretches);
  const week = useAppStore(x => x.strWeek);
  const weekStart = useAppStore(x => x.weekStart);
  const today = useToday(x => x.today);
  const s = useAppStore.getState();
  const wk = ymd(weekStart);
  const thisWeek = ymd(weekStartOf(today)) === wk;
  const [pick, setPick] = useState<{ wk: string; d: number } | null>(null); // {wk, d}: the phone's day, only for the week it was picked in
  const day = pick && pick.wk === wk ? pick.d : thisWeek ? today.getDay() : 0;
  const choose = (d: number) => setPick({ wk, d });
  const wide = useWide();
  // Same as the Board (lib/boardMount.ts): a phone draws the selected day's stretches at once and the other days on idle. That hook counts days from 1.
  const dayDrawn = useMountedDays(day + 1, wide);
  const [arming, setArming] = useState<string | null>(null); // the added stretch whose Remove was pressed once
  const [occOpen, setOccOpen] = useState<Record<string, boolean>>(readOccOpen); // the phone's Occasional fold, per section and day (`occKey`); remembered on this device (lib/occFoldOpen.ts)
  const toggleOcc = (p: StretchPhase, d: number) => { const k = occKey(p, d); const next = !occOpen[k]; writeOccOpen(p, d, next); setOccOpen(v => ({ ...v, [k]: next })); };

  const fold = useGroupFold(); // which groups are shut, remembered on this device (lib/groupFold.ts)
  const toggleGroup = (g: FoldGroup) => fold.set([g], !fold.closed(g));

  const weekRow = (
    <div className="weeknav">
      <h2 className="cond">{fmtShort(weekStart)} – {fmtShort(addDays(weekStart, 6))}</h2>
      {showThisWeek(thisWeek) && <button type="button" className="btn sm ghost" onClick={() => s.gotoWeek('today')}>This week</button>}
    </div>
  );
  const addBtn = <button type="button" className="btn sm primary stradd" id="stretch-add" onClick={() => s.openModal({ type: 'stretch' })}>+ New stretch</button>;
  const tabs = stretchTabs(thisWeek ? today.getDay() : null);

  return (
    <div className="strroot">
      {wide && (
        <div className="swk">
          {weekRow}
          {addBtn}
        </div>
      )}
      {!wide && <WeekDayCard tabs={tabs} selected={String(day)} idPrefix="sdaytab-" controls={id => `scol-${id}`} onPick={id => choose(Number(id))} afterClick={() => window.scrollTo({ top: 0, behavior: motionOK() ? 'auto' : 'instant' })} under={<div className="stradd-row">{addBtn}</div>}>{weekRow}</WeekDayCard>}
      <RemovedNotice scope="stretches" />
      {items.length === 0 && <StretchFirstRun />}

      {/* an empty list shows only the first-run card: day columns with nothing in them hold nothing to focus */}
      {(items.length > 0 || week.extra.length > 0) && <div className="board">
        {DAYS7.map(d => {
          const extras = extrasOn(week, d);
          const drawn = dayDrawn(d + 1);
          const anyOn = items.some(i => onDay(i, d)); const hasOcc = items.some(i => i.tier === 'secondary'); // sections show when a stretch is on this day or Occasional has any
          const dayGroups: FoldGroup[] = PHASES.flatMap(phase => (['primary', 'secondary'] as const).flatMap(tier => groupsOf(items, tier, tier === 'primary' ? d : undefined, phase).map(g => ({ phase, tier, name: g.name }))));
          const closedKeys = new Set(dayGroups.filter(fold.closed).map(g => groupKey(g.phase, g.tier, g.name)));
          const foldAll = foldAllAction(dayGroups.map(g => groupKey(g.phase, g.tier, g.name)), k => closedKeys.has(k));
          return (
            <section key={d} id={`scol-${d}`} aria-labelledby={`scolh-${d}`} className={`col${d === day ? ' sel' : ''}`}>
              <div className="colhead">
                <div>
                  <h3 id={`scolh-${d}`}>{DAY_NAMES[d]}</h3>
                </div>
                {foldAll && <button type="button" className="btn sm ghost foldall" id={`sfoldall-${d}`} onClick={() => fold.set(dayGroups, foldAll.close)}>{foldAll.label}</button>}
              </div>
              <RemovedNotice scope={`sday:${wk}:${d}`} />
              {!drawn ? null : <>
              {!anyOn && !hasOcc && !extras.length && <p className="note">No stretches on {DAY_NAMES[d]} yet. Use + New stretch.</p>}
              {extras.length > 0 && (
                <article className="card">
                  <span className="tag">Added for this day</span>
                  {extras.map(x => <Row key={x.id} d={d} s={s} id={x.id} n={x.n} url={x.url} note={x.note} removing={arming === x.id}
                    extra={<ArmedButton className={`btn sm ${arming === x.id ? 'danger' : 'ghost'}`} aria-label={`Remove ${x.n} from ${DAY_NAMES[d]}`} label="Remove" armedLabel="Tap again to remove" onArmedChange={a => setArming(a ? x.id : null)} onConfirm={() => { setArming(null); s.removeStretchExtra(x.id); }} />} />)}
                </article>
              )}
              {(anyOn || hasOcc) && PHASES.map(p => <PhaseSection key={p} d={d} phase={p} wide={wide} occOpen={!!occOpen[occKey(p, d)]} onToggleOcc={() => toggleOcc(p, d)} closed={fold.closed} toggle={toggleGroup} />)}
              </>}
            </section>
          );
        })}
      </div>}
      <StretchExperiments day={day} />
    </div>
  );
}
