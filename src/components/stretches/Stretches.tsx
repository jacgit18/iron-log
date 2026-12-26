import type { Stretch, StretchPhase, StretchTier } from '../../types.ts';
import { useState, type ReactNode } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import { weekStartOf, ymd, addDays, fmtShort, DAY_NAMES } from '../../shared/dates.js';
import { groupsOf, dayTally, isStretchDone, extrasOn, emptyPhaseNote, occasionalFold, occasionalTally, onDay, phaseTally, tierLabel, weekProgress, OCCASIONAL, PHASES, PHASE_HEAD, STRETCH_DAYS, WARM_GROUP } from '../../lib/stretches.js';
import { hasFilter, matchesQuery } from '../../lib/experimentFilter.js';
import { motionOK } from '../../lib/motion.js';
import { occKey, readOccOpen, writeOccOpen } from '../../lib/occFoldOpen.js';
import { countTab, type DayTab } from '../../lib/weekDayTabs.js';
import { useMountedDays } from '../board/useMountedDays.js';
import { useSwipeCard } from '../board/useSwipeCard.js';
import { useWide } from '../board/useWide.js';
import ArmedButton from '../ArmedButton.jsx';
import ExperimentCard from '../ExperimentCard.jsx';
import ExperimentSearch from '../ExperimentSearch.jsx';
import Icon from '../Icon.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import WeekDayCard from '../WeekDayCard.js';
import { Link, Row } from './StretchRow.jsx';
import StretchFirstRun from './StretchFirstRun.jsx';
import './Stretches.css';
import '../board/Experiments.css';

const DAYS7 = Array.from({ length: STRETCH_DAYS }, (_, i) => i);

function GroupCard({ d, name, items, tier, phase, pill }: { d: number; name: string; items: Stretch[]; tier: StretchTier; phase: StretchPhase; pill?: string }) {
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

// Occasional on a phone: one closed fold row ("Occasional 1/3") that opens the groups; its label is the row, so the cards inside carry no pill.
function OccasionalFold({ d, phase, open, onToggle, children }: { d: number; phase: StretchPhase; open: boolean; onToggle: () => void; children: ReactNode }) {
  const items = useAppStore(x => x.stretches);
  const week = useAppStore(x => x.strWeek);
  const f = occasionalFold(occasionalTally(items, week, d, phase));
  return (
    <>
      <button type="button" className="occfold" id={`socc-btn-${phase}-${d}`} aria-expanded={open} aria-controls={`socc-${phase}-${d}`} onClick={onToggle}>
        <span className="tag">{f.text}</span>{' '}
        <span className="occn">{f.count}<span className="vh"> done</span><Icon name={open ? 'chevron-up' : 'chevron-down'} /></span>
      </button>
      <div className="occlist" id={`socc-${phase}-${d}`} hidden={!open}>{open && children}</div>
    </>
  );
}

// One half of a day: Pre-workout (Dynamic) or Post-workout (Static). Its header carries the section's own count, which also ticks the section; Occasional sits at the foot
// (a closed fold on a phone, pills from 700 px). An empty section is one line, never hidden.
function PhaseSection({ d, phase, wide, occOpen, onToggleOcc }: { d: number; phase: StretchPhase; wide: boolean; occOpen: boolean; onToggleOcc: () => void }) {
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
      <Experiments day={day} />
    </div>
  );
}
