import type { StretchPhase } from '../../types.ts';
import { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import { weekStartOf, ymd, addDays, fmtShort, DAY_NAMES } from '../../shared/dates.js';
import { dayTally, extrasOn, onDay, weekProgress, PHASES, STRETCH_DAYS } from '../../lib/stretches.js';
import { motionOK } from '../../lib/motion.js';
import { occKey, readOccOpen, writeOccOpen } from '../../lib/occFoldOpen.js';
import { countTab, type DayTab } from '../../lib/weekDayTabs.js';
import { useMountedDays } from '../board/useMountedDays.js';
import { useWide } from '../board/useWide.js';
import ArmedButton from '../ArmedButton.jsx';
import Icon from '../Icon.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import WeekDayCard from '../WeekDayCard.js';
import { Row } from './StretchRow.jsx';
import PhaseSection from './PhaseSection.jsx';
import SkipBox from './SkipBox.jsx';
import StretchExperiments from './StretchExperiments.jsx';
import StretchFirstRun from './StretchFirstRun.jsx';
import './Stretches.css';
import '../board/Experiments.css';

const DAYS7 = Array.from({ length: STRETCH_DAYS }, (_, i) => i);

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

  const prog = wide ? weekProgress(items, week, thisWeek ? today.getDay() : null) : null; // only the desktop card shows it

  const weekRow = (
    <div className="weeknav">
      <button type="button" className="btn sm" aria-label="Previous week" onClick={() => s.gotoWeek('prev')}><Icon name="chevron-left" /></button>
      <h2 className="cond">{fmtShort(weekStart)} – {fmtShort(addDays(weekStart, 6))}</h2>
      <button type="button" className="btn sm" aria-label="Next week" onClick={() => s.gotoWeek('next')}><Icon name="chevron-right" /></button>
      {!thisWeek && <button type="button" className="btn sm ghost" onClick={() => s.gotoWeek('today')}>This week</button>}
    </div>
  );
  const addBtn = <button type="button" className="btn sm primary stradd" id="stretch-add" onClick={() => s.openModal({ type: 'stretch' })}>+ New stretch</button>;
  const tabs: DayTab[] = DAYS7.map(d => { const t = dayTally(items, week, d); return countTab(String(d), DAY_NAMES[d].slice(0, 3), DAY_NAMES[d], t, t.skipped ? 'skipped' : undefined); });

  return (
    <div className="strroot">
      {wide && prog && (
        <div className="swk">
          {weekRow}
          {addBtn}
          <div className="swk-prog">
            <span role="status">{prog.text}</span>
            <div className="swk-bar" aria-hidden="true"><i style={{ width: `${prog.pct}%` }} /></div>
          </div>
        </div>
      )}
      {!wide && <WeekDayCard tabs={tabs} selected={String(day)} idPrefix="sdaytab-" controls={id => `scol-${id}`} onPick={id => choose(Number(id))} afterClick={() => window.scrollTo({ top: 0, behavior: motionOK() ? 'auto' : 'instant' })} under={<div className="stradd-row">{addBtn}</div>}>{weekRow}</WeekDayCard>}
      <RemovedNotice scope="stretches" />
      {items.length === 0 && <StretchFirstRun />}

      <div className="board">
        {DAYS7.map(d => {
          const t = dayTally(items, week, d);
          const extras = extrasOn(week, d);
          const allIds = [...items.filter(i => onDay(i, d)).map(i => i.id), ...extras.map(x => x.id)];
          const drawn = dayDrawn(d + 1);
          const anyOn = allIds.length > extras.length; const hasOcc = items.some(i => i.tier === 'secondary'); // sections show when a stretch is on this day or Occasional has any
          return (
            <section key={d} id={`scol-${d}`} aria-labelledby={`scolh-${d}`} className={`col${t.full || t.skipped ? ' complete' : ''}${t.skipped ? ' skipd' : ''}${d === day ? ' sel' : ''}`}>
              <div className="colhead">
                <input type="checkbox" className="chk" id={`sday-${d}`} checked={t.full} disabled={!allIds.length || t.skipped} aria-label={`Mark all of ${DAY_NAMES[d]} done`} onChange={e => s.setStretchesDone(d, allIds, e.target.checked)} />
                <div>
                  <h3 id={`scolh-${d}`}>{DAY_NAMES[d]}</h3>
                </div>
                <SkipBox d={d} skipped={!!t.skipped} onSkip={() => s.skipStretchDay(d, !t.skipped)} />
              </div>
              <RemovedNotice scope={`sday:${wk}:${d}`} />
              {!drawn ? null : t.skipped ? <p className="note">Skipped. It doesn’t count for or against this week.</p> : <>
              {!anyOn && !hasOcc && !extras.length && <p className="note">No stretches on {DAY_NAMES[d]} yet. Use + New stretch.</p>}
              {extras.length > 0 && (
                <article className="card">
                  <span className="tag">Added for this day</span>
                  {extras.map(x => <Row key={x.id} d={d} s={s} id={x.id} n={x.n} url={x.url} note={x.note} removing={arming === x.id}
                    extra={<ArmedButton className={`btn sm ${arming === x.id ? 'danger' : 'ghost'}`} aria-label={`Remove ${x.n} from ${DAY_NAMES[d]}`} label="Remove" armedLabel="Tap again to remove" onArmedChange={a => setArming(a ? x.id : null)} onConfirm={() => { setArming(null); s.removeStretchExtra(x.id); }} />} />)}
                </article>
              )}
              {(anyOn || hasOcc) && PHASES.map(p => <PhaseSection key={p} d={d} phase={p} wide={wide} occOpen={!!occOpen[occKey(p, d)]} onToggleOcc={() => toggleOcc(p, d)} />)}
              </>}
            </section>
          );
        })}
      </div>
      <StretchExperiments day={day} />
    </div>
  );
}
