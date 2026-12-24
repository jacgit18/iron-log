import type { Stretch, StretchTier } from '../../types.ts';
import type { AppState } from '../../store/types.ts';
import { useState, type ReactNode } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import { weekStartOf, ymd, addDays, fmtShort, DAY_NAMES } from '../../shared/dates.js';
import { groupsOf, dayTally, isStretchDone, extrasOn, onDay, weekProgress, STRETCH_DAYS } from '../../lib/stretches.js';
import { hasFilter, matchesQuery } from '../../lib/experimentFilter.js';
import { motionOK } from '../../lib/motion.js';
import { countTab, type DayTab } from '../../lib/weekDayTabs.js';
import { useMountedDays } from '../board/useMountedDays.js';
import { useSwipeCard } from '../board/useSwipeCard.js';
import { useWide } from '../board/useWide.js';
import ArmedButton from '../ArmedButton.jsx';
import ExperimentCard from '../ExperimentCard.jsx';
import ExperimentSearch from '../ExperimentSearch.jsx';
import Icon from '../Icon.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import WatchLink from '../WatchLink.jsx';
import WeekDayCard from '../WeekDayCard.js';
import StepMarker from './StepMarker.jsx';
import WarmUp from './WarmUp.jsx';
import StretchFirstRun from './StretchFirstRun.jsx';
import './Stretches.css';
import '../board/Experiments.css';

const DAYS7 = Array.from({ length: STRETCH_DAYS }, (_, i) => i);

function Link({ n, url, size = 'compact' }: { n: string; url?: string; size?: 'compact' | 'icon' }) {
  return url ? <WatchLink url={url} name={n} size={size} /> : null;
}

function Row({ d, s, id, n, url, note, extra, removing, steps, onEdit }: { d: number; s: AppState; id: string; n: string; url?: string; note?: string; extra?: ReactNode; removing?: boolean; steps?: Pick<Stretch, 'steps' | 'step'>; onEdit?: () => void }) {
  const week = useAppStore(x => x.strWeek);
  const done = isStretchDone(week, d, id);
  return (
    <div className={`ex strrow${done ? ' idone' : ''}${removing ? ' removing' : ''}`}>
      {removing && <span className="rmtag">Will be removed · tap Remove again</span>}
      <div className="exname">
        <input type="checkbox" className="chk" id={`schk-${d}-${id}`} checked={done} aria-label={`Mark ${n} done`} onChange={e => s.setStretchDone(d, id, e.target.checked)} />
        {onEdit
          ? <button type="button" className="exh rmname strname" id={`sedit-${d}-${id}`} aria-label={`Edit ${n}`} onClick={onEdit}>{n}</button>
          : <span className="exh rmname">{n}</span>}
        <Link n={n} url={url} size="icon" />
        {extra}
      </div>
      {note && <div className="note">{note}</div>}
      {steps?.steps && <StepMarker item={{ id, n, ...steps }} d={d} onMove={dir => s.moveStretchStep(id, dir)} />}
    </div>
  );
}

function GroupCard({ d, name, items, tier }: { d: number; name: string; items: Stretch[]; tier: StretchTier }) {
  const s = useAppStore.getState();
  const week = useAppStore(x => x.strWeek);
  const ids = items.map((i) => i.id); const all = ids.every((id) => isStretchDone(week, d, id)); const nDone = ids.filter(id => isStretchDone(week, d, id)).length;
  // Swipe right ticks the whole group, either way puts a done group back: the group's tick-all button's own action. No skip: that is per day.
  const sw = useSwipeCard({ state: all ? 'done' : 'open', canDone: true, canSkip: false, act: a => s.setStretchesDone(d, ids, a === 'done') });
  return (
    <article className={`card${all ? ' done' : ''}${sw.className}`} aria-label={`${name}, ${tier}`} {...sw.data} style={sw.style} {...sw.props}>
      <div className="row1 grphead">
        <span className="tag">{name}</span>
        {/* The count is also the group's tick-all button (no second tick box beside the name): pressed when every stretch in it is done. */}
        <button type="button" className="btn sm ghost grpall" id={`sgrp-${d}-${tier}-${name}`} aria-pressed={all} aria-label={`${nDone}/${ids.length} of ${name} done`} aria-describedby={`sgrph-${d}-${tier}-${name}`} onClick={() => s.setStretchesDone(d, ids, !all)}>
          <span className="count" aria-hidden="true">{nDone}/{ids.length}</span>
        </button>
        <span className="vh" id={`sgrph-${d}-${tier}-${name}`}>Press to tick or clear the whole group</span>
      </div>
      {items.map((i) => <Row key={i.id} d={d} s={s} id={i.id} n={i.n} url={i.url} note={i.note} steps={i} onEdit={() => s.openModal({ type: 'stretch', id: i.id })} />)}
    </article>
  );
}

function Experiments({ day }: { day: number }) {
  const items = useAppStore(x => x.stretchExps);
  const added = useAppStore(x => x.strWeek.extra);
  const s = useAppStore.getState();
  const [pick, setPick] = useState<Record<string, number>>({});
  const [q, setQ] = useState('');
  if (q && !hasFilter(items.length)) setQ(''); // the search hides on a short list: forget its text, so it does not come back filled in
  const shown = hasFilter(items.length) ? items.filter(e => matchesQuery(q, e.n, e.note)) : items; // the search shows only on a long list
  return (
    <section className="experiments" aria-labelledby="sexp-h">
      <div className="exphead">
        <h2 id="sexp-h" className="cond" tabIndex={-1}>Stretches to try</h2>
        <button type="button" className="btn sm" id="sexp-add" onClick={() => s.openModal({ type: 'stretchexp' })}>+ Add stretch</button>
      </div>
      <RemovedNotice scope="stretchexps" />
      {hasFilter(items.length) && <ExperimentSearch id="sexp-q" q={q} onQ={setQ} shown={shown.length} total={items.length} what="stretches" />}
      {!items.length ? <p className="note">Stretches you saw somewhere and want to test. Keep them here, then add them to a day.</p> : !shown.length ? <p className="note">No stretch matches. Clear the search.</p> : (
        <ul className="explist">
          {shown.map(e => {
            const to = pick[e.id] ?? day;
            const on = [...new Set(added.filter(x => x.n === e.n).map(x => x.day))].sort((a, b) => a - b); // the days of this week it is already on
            return (
              <ExperimentCard key={e.id} id={e.id} prefix="sexp" name={e.n} tag={e.fromLibrary ? `${e.group ? `${e.group} · ` : ''}moved from Library only` : e.group} note={e.note}
                detail={<>{on.length > 0 && <div className="note onday">On {on.map(d => DAY_NAMES[d]).join(', ')} this week</div>}<Link n={e.n} url={e.url} size="icon" /></>}
                days={DAYS7.map(d => ({ value: d, label: DAY_NAMES[d] }))} to={to} onTo={d => setPick(p => ({ ...p, [e.id]: d }))} onAdd={() => s.addStretchToDay(e.id, to)}
                extra={<button type="button" className="btn sm ghost" aria-label={`Add ${e.n} to my stretches`} onClick={() => s.openModal({ type: 'stretch', fromExp: e.id })}>To my stretches</button>}
                onEdit={() => s.openModal({ type: 'stretchexp', id: e.id })} onDelete={() => s.deleteStretchExp(e.id)} />
            );
          })}
        </ul>
      )}
    </section>
  );
}

// The Skip box in the day header: the same place and look as Rest on the Workout board. Ticked = the day is skipped (it counts for or against nothing).
function SkipBox({ d, skipped, onSkip }: { d: number; skipped: boolean; onSkip: () => void }) {
  return (
    <label className="restchk">
      <span className="cond" aria-hidden="true">{skipped ? 'Skipped' : 'Skip'}</span>
      <input type="checkbox" className="chk" id={`sskip-${d}`} checked={skipped} aria-label={`Skip ${DAY_NAMES[d]}`} onChange={onSkip} />
    </label>
  );
}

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
  const secondary = groupsOf(items, 'secondary');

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
              {drawn && items.length > 0 && <WarmUp d={d} />}
              {!drawn ? null : t.skipped ? <p className="note">Skipped. It doesn’t count for or against this week.</p> : <>
              {!groupsOf(items, 'primary', d).length && !extras.length && <p className="note">No stretches on {DAY_NAMES[d]} yet. Use + New stretch.</p>}
              {groupsOf(items, 'primary', d).map(g => <GroupCard key={g.name} d={d} name={g.name} items={g.items} tier="primary" />)}
              {extras.length > 0 && (
                <article className="card">
                  <span className="tag">Added for this day</span>
                  {extras.map(x => <Row key={x.id} d={d} s={s} id={x.id} n={x.n} url={x.url} note={x.note} removing={arming === x.id}
                    extra={<ArmedButton className={`btn sm ${arming === x.id ? 'danger' : 'ghost'}`} aria-label={`Remove ${x.n} from ${DAY_NAMES[d]}`} label="Remove" armedLabel="Tap again to remove" onArmedChange={a => setArming(a ? x.id : null)} onConfirm={() => { setArming(null); s.removeStretchExtra(x.id); }} />} />)}
                </article>
              )}
              {secondary.length > 0 && <div className="sect">Once in a while</div>}
              {secondary.map(g => <GroupCard key={g.name} d={d} name={g.name} items={g.items} tier="secondary" />)}
              </>}
            </section>
          );
        })}
      </div>
      <Experiments day={day} />
    </div>
  );
}
