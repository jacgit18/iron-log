import type { FlatSlot } from '../../types.ts';
import { Fragment, useCallback, useRef, useState, type DragEvent, type TouchEvent } from 'react';
import type { MuscleKey } from '../../types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import { exInfo } from '../../lib/data.js';
import { eqOptions } from '../../lib/equipment.js';
import { MUSCLES, M_KEYS, matchesFilter, muscleRank } from '../../lib/muscles.js';
import { weekStartOf, ymd, addDays, fmtShort, fmtDayDate } from '../../shared/dates.js';
import { addWeekday } from '../../lib/stretchAdd.js';
import { colOf, restDatesOf, restsOf, weekSlots, weekSlotsAll, workoutsOf, tally, currentLayout, isOpen, isSkipped, progName, DAYS, dayAt, dayTitle, dayDate, todayCol, leftovers, moveTargets, onlyElsewhere } from '../../lib/logic.js';
import { countTab, type DayTab } from '../../lib/weekDayTabs.js';
import { boardFilterCount, boardFilterSummary } from '../../lib/boardFilter.js';
import { LS } from '../../lib/storage.js';
import { motionOK } from '../../lib/motion.js';
import Card from './Card.jsx';
import BodyWeightRow, { type BodyWeightDraft } from './BodyWeightRow.jsx';
import Experiments from './Experiments.jsx';
import FinishedGroup from './FinishedGroup.jsx';
import FirstRun from './FirstRun.jsx';
import InjurySwitch from './InjurySwitch.jsx';
import AddMenu from './AddMenu.js';
import ModeSelect from './ModeSelect.js';
import Icon from '../Icon.jsx';
import ProgramSwitch from './ProgramSwitch.js';
import RemovedNotice from '../RemovedNotice.jsx';
import StretchDay from './StretchDay.jsx';
import StretchExperiments from '../stretches/StretchExperiments.jsx';
import StretchFirstRun from '../stretches/StretchFirstRun.jsx';
import WeekDayCard from '../WeekDayCard.js';
import { weekdayOfCol } from '../../lib/mergedDay.js';
import { useBoardFilter } from './useBoardFilter.js';
import { useMountedDays } from './useMountedDays.js';
import { useStretchSections } from './useStretchSections.js';
import { useWide } from './useWide.js';
import './BoardTop.css';
import './DayCount.css';
import './DayHeader.css';
import './Leftovers.css';
import './WeekSection.css';

const LONG_DAY = 4; // a phone day with more cards than this draws its Post-workout stretches on idle (see StretchDay); a shorter one draws them at once

// Cards moved in from another day are grouped under their own heading.
const secOf = (s: FlatSlot, day: number) => (s.day === day ? s.sec : 'Moved here');
const tipHidden = (k: string) => LS.get(k) === 1; // stored as the string "1", same as the vanilla app

// "↔ from Day N" tab on the top edge of a day that just swapped; it floats, so no card moves when it comes or goes.
const swapFrom = (swapFlash: number[] | null, d: number) => swapFlash?.includes(d) ? <div className="swapfrom">↔ from Day {swapFlash[0] === d ? swapFlash[1] : swapFlash[0]}</div> : null;

// The date line under a day's title, "Sunday" over "09/27". The room for the longest one ("Wednesday" over "00/00") is always held (the hidden pad), so
// stamping a date changes no width or height in the header: the Rest box and the swap arrows stay where they were. Until a date is stamped
// (`nodate`) the title drops into that room so it lines up with the day's tick box (DayHeader.css); stamping lifts it above the date.
// On a rest day the date is a button that opens the date sheet (RestDateSheet): same text, size and place, underlined with dots. A rest with
// no date yet (an older week) keeps the empty room, and the button fills it so a date can still be set.
function DayDate({ date, restDay }: { date?: string | null; restDay?: number }) {
  const [name, md] = date ? fmtDayDate(date).split(' ') : [];
  return (
    <div className={`sub daydate${date ? '' : ' nodate'}`}>
      <span className="dd-pad" aria-hidden="true"><span>Wednesday</span><span>00/00</span></span>
      {restDay != null
        ? <button type="button" className="dd-text dd-edit" id={`restdate-${restDay}`} aria-label={`Change rest date, Day ${restDay}`} onClick={() => useAppStore.getState().openModal({ type: 'restdate', day: restDay })}>{date && <><span>{name}</span><span>{md}</span></>}</button>
        : date && <span className="dd-text"><span>{name}</span><span>{md}</span></span>}
    </div>
  );
}

// Left/right arrows that swap a column with its neighbor. Focus follows the workout to its new column.
function SwapArrows({ d }: { d: number }) {
  const rest = useAppStore(s => s.week.rest) || [];
  const swap = (dir: number) => {
    if (!useAppStore.getState().swapDays(d, dir)) return;
    const e = d + dir;
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => {
      (document.getElementById(`swap-${e}-${dir}`) || document.getElementById(`swap-${e}-${-dir}`))?.focus();
      document.getElementById(`col-${e}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: motionOK() ? 'smooth' : 'instant' }); // the day it moved to, in sight
    });
  };
  const label = (n: number) => (rest.includes(d) ? (rest.includes(n) ? `Day ${n} is also a rest day` : `Move rest day to Day ${n}`) : rest.includes(n) ? `Swap Day ${d} with the rest day` : `Swap Day ${d} with Day ${n}`);
  return (
    <span className="swaps">
      {d > 1 ? <button type="button" className="btn sm ghost swapbtn" id={`swap-${d}--1`} aria-label={label(d - 1)} onClick={() => swap(-1)}><Icon name="chevron-left" /></button> : <span className="swapgap" aria-hidden="true" />}
      <span className="swaplabel" aria-hidden="true"><span className="swapicon"><Icon name="swap" /></span>Swap day</span>
      {d < DAYS.length ? <button type="button" className="btn sm ghost swapbtn" id={`swap-${d}-1`} aria-label={label(d + 1)} onClick={() => swap(1)}><Icon name="chevron-right" /></button> : <span className="swapgap" aria-hidden="true" />}
    </span>
  );
}

export default function Board({ bodyWeight }: { bodyWeight: BodyWeightDraft }) {
  const wide = useWide(); // a wide screen draws the body weight next to the mode menu (BoardTab.tsx); a phone keeps it under the notices, here
  const cfg = useAppStore(s => s.cfg);
  const week = useAppStore(s => s.week);
  const weekStart = useAppStore(s => s.weekStart);
  const logs = useAppStore(s => s.logs);
  const programs = useAppStore(s => s.programs);
  const storeMode = useAppStore(s => s.storeMode);
  const mDay = useAppStore(s => s.mDay);
  const swapFlash = useAppStore(s => s.swapFlash);
  const noStretches = useAppStore(s => s.stretches.length === 0);
  const sx = useStretchSections(); // the stretch sections of every day share these folds
  const today = useToday(s => s.today);
  const st = useAppStore.getState();

  const progKey = st.activeProgKey();
  const prog = st.activeProgram(); // a week that is over shows what it ran (ADR 022)
  const fromRecord = st.shownFromRecord();
  const slots = weekSlots(prog, week, st.weekKey());
  const cols = currentLayout(week, slots);
  const rest = restsOf(week);
  const restDates = restDatesOf(week);
  const wk = ymd(weekStart);

  // Phones show one day; default to the first day that still has open work.
  let day = mDay;
  if (day == null) { day = DAYS.find(d => !rest.includes(d)) ?? null; for (const d of DAYS) { if (!rest.includes(d) && cols[d].some(s => isOpen(s, week))) { day = d; break; } } }

  // A phone draws the selected day's cards first and the other days one per idle slice (lib/boardMount.ts); a wide screen draws all seven.
  const dayDrawn = useMountedDays(day, wide);
  const stretchDay = weekdayOfCol(day ?? 1) ?? 0; // Stretches to try offers the selected day's weekday first (column d is weekday d-1)

  // A rest on an empty day takes its place and asks nothing. One workout that no longer fits is skipped with a message (the store).
  // Two or more ask first: skip them for the week, or cancel and move them yourself.
  const tickRest = (d: number) => {
    const over = st.restOverflow(d); const days = workoutsOf(week, over);
    if (days.length > 1 && !window.confirm(`A rest day on Day ${d} leaves no room for ${days.length} workouts this week:\n\n${days.map(l => `• Day ${colOf(week, week.moved[l[0].id] || l[0].day)}: ${[...new Set(l.flatMap(s => s.items.map(it => exInfo(cfg, it.ex).n)))].slice(0, 3).join(', ')}`).join('\n')}\n\nOK skips them for this week. Cancel lets you move them first.`)) return;
    st.setRestDay(d, { skipOverflow: true });
  };
  const [, forceTips] = useState(0);
  const hideTip = (k: string) => { LS.set(k, 1); forceTips(n => n + 1); };

  // Yesterday's column (this week only, not on Sunday): cards with nothing checked, unless hidden for today.
  const yCol = todayCol(today) - 1; const todayKey = ymd(today);
  const left = ymd(weekStartOf(today)) === wk && yCol >= 1 && LS.get('hideleftovers') !== todayKey && !onlyElsewhere(slots, week) ? leftovers(week, slots, yCol) : [];
  const addDay = addWeekday(wide, day as number, today.getDay()); // the weekday the + Add menu adds a stretch for
  const targets = left.length ? moveTargets(week, slots, yCol) : [];
  const filter = { muscle: useBoardFilter(f => f.muscle), eq: useBoardFilter(f => f.eq) }; // a phone picks them in a sheet (BoardFilterSheet)
  const { set: setFilter, clear: clearFilter } = useBoardFilter.getState();
  const eqLabel = filter.eq ? eqOptions(cfg).find(o => o.id === filter.eq)?.name ?? '' : '';
  // Equipment filters cards out; a muscle only sorts them: cards that train it come first (primary, then secondary).
  const filtering = !!filter.eq;
  const sorting = !!filter.muscle;
  const rank = (s: FlatSlot) => muscleRank(cfg, s, filter.muscle);
  const shown = (list: FlatSlot[]) => {
    const l = filtering ? list.filter((s) => matchesFilter(cfg, s, { eq: filter.eq })) : list;
    return sorting ? l.map(s => [s, rank(s)] as const).sort((a, b) => a[1] - b[1]).map(([s]) => s) : l; // stable: program order within a rank
  };
  const muscleName = filter.muscle ? MUSCLES[filter.muscle as MuscleKey].n : '';
  const RANK_SEC = [`Primary: ${muscleName}`, `Secondary: ${muscleName}`, 'Other'];
  const headOf = (s: FlatSlot, day: number) => (sorting ? RANK_SEC[rank(s)] : secOf(s, day));
  const [pick, setPick] = useState<number | null>(null);
  const moveTo = targets.includes(pick as number) ? pick : targets[0];
  const hideLeftovers = () => { LS.set('hideleftovers', todayKey); forceTips(n => n + 1); };

  // Desktop drag and drop between day columns.
  const [dragId, setDragId] = useState<string | null>(null);
  const [overDay, setOverDay] = useState<number | null>(null);
  // The same functions on every draw, so a memoized Card is not redrawn for them.
  const onDragStart = useCallback((e: DragEvent, id: string) => { setDragId(id); try { e.dataTransfer!.setData('text/plain', id); e.dataTransfer!.effectAllowed = 'move'; } catch { /* old browsers */ } }, []);
  const onDragEnd = useCallback(() => { setDragId(null); setOverDay(null); }, []);

  // Swipe between days on phones.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: TouchEvent) => {
    if ((e.target as Element).closest('select,input,button,a,.explist')) { swipe.current = null; return; }
    swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const s0 = swipe.current; swipe.current = null;
    if (!s0 || !window.matchMedia('(max-width:700px)').matches) return;
    const dx = e.changedTouches[0].clientX - s0.x, dy = e.changedTouches[0].clientY - s0.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 45) { const n = Math.min(DAYS.length, Math.max(1, (day as number) + (dx < 0 ? 1 : -1))); if (n !== day) st.setMDay(n); }
  };

  // weekNav is the week switcher, shared by both layouts. weekRow (switcher and program switch) is the phone's: the top of the joined week and day card (WeekDayCard). A wide screen composes weekNav, ProgramSwitch, ModeSelect and BodyWeightRow in its own card (.wsec) below, so keep the ProgramSwitch placement in step.
  const weekNav = (
    <div className="weeknav">
      <button type="button" className="btn sm" aria-label="Previous week" onClick={() => st.gotoWeek('prev')}><Icon name="chevron-left" /></button>
      <h2 className="cond">{fmtShort(weekStart)} – {fmtShort(addDays(weekStart, 6))}</h2>
      <button type="button" className="btn sm" aria-label="Next week" onClick={() => st.gotoWeek('next')}><Icon name="chevron-right" /></button>
      {ymd(weekStartOf(today)) !== wk && <button type="button" className="btn sm ghost" onClick={() => st.gotoWeek('today')}>This week</button>}
    </div>
  );
  const weekRow = (
    <>
      {weekNav}
      <ProgramSwitch />
    </>
  );
  // Two notices explain an empty or wrong board, so they stay above the filter row on a phone; the tip and the leftovers go under Body weight there.
  const missingNotice = !fromRecord && !programs[progKey] && <div className="notice">{progName(cfg, progKey)} is scheduled this week but hasn't been added yet, so {progName(cfg, 'A')} is shown.</div>;
  const notices = (
    <>
      {storeMode === 'local' && !tipHidden('hidelocal') && (
        <div className="notice tip">
          <span>{window.claude ? 'Saving on this device only. Open the published page on claude.ai to keep your log everywhere.' : 'Your data is saved in this browser only. Use Export all data in Settings to keep a copy.'}</span>
          <button type="button" className="btn sm ghost" onClick={() => hideTip('hidelocal')}>Got it</button>
        </div>
      )}
      {left.length > 0 && (
        <div className="notice leftovers" role="status">
          <div className="lohead">
            <span>Day {yCol} has {left.length} unchecked exercise{left.length > 1 ? 's' : ''}.</span>
            <button type="button" className="btn sm ghost" onClick={hideLeftovers}>Not now</button>
          </div>
          <div className="actions">
            <button type="button" className="btn sm" onClick={() => st.skipCards(left.map(s => s.id))}>Skip all {left.length}</button>
            {targets.length > 0 && (
              <span className="inline">
                <label htmlFor="leftover-to">Move to</label>
                <select id="leftover-to" value={moveTo ?? ''} onChange={e => setPick(Number(e.target.value))}>
                  {targets.map(c => <option key={c} value={c}>Day {c}{c === yCol + 1 ? ' (today)' : ''}</option>)}
                </select>
                <button type="button" className="btn sm" onClick={() => st.moveCards(left.map(s => s.id), moveTo as number)}>Move</button>
              </span>
            )}
          </div>
        </div>
      )}
      <RemovedNotice scope="stretches" />
      {noStretches && <StretchFirstRun />}
    </>
  );
  const firstRun = slots.length === 0 && weekSlotsAll(prog, week, st.weekKey()).length === 0 && <FirstRun />; // every card switched off is an empty Board, not a first run
  // Only the phone card draws them. The name starts with the visible text ("D1 0/11") so voice control users can say what they see (WCAG 2.5.3).
  const tabs: DayTab[] = wide ? [] : DAYS.map(d => ({ ...countTab(String(d), `D${d}`, `Day ${d}`, tally(cols[d], week), rest.includes(d) ? 'rest' : undefined), swapped: !!swapFlash?.includes(d) }));

  // The phone's filter row, the top of the joined card (brief board-card-filters-weight): the Sort button (opens the Sort and filter sheet) at the left, the Injury prevention switch at the right, the summary of what is on under them. Body weight is the card's `under`.
  const cardHead = (
    <>
      <button type="button" className="btn wdc-sort" aria-label={boardFilterCount(filter) ? `Sort ${boardFilterCount(filter)} on, and filter` : 'Sort and filter'} onClick={() => st.openModal({ type: 'boardfilter' })}>
        <Icon name="filter" /><span aria-hidden="true">Sort</span>{boardFilterCount(filter) > 0 && <span className="filterbadge" aria-hidden="true">{boardFilterCount(filter)}</span>}
      </button>
      <InjurySwitch />
      <ModeSelect />
      {addDay !== null && <AddMenu weekday={addDay} />}
      {boardFilterCount(filter) > 0 && (
        <div className="filtersummary" role="status">
          <span>{boardFilterSummary(muscleName, eqLabel)}</span>
          <button type="button" className="btn sm ghost" onClick={clearFilter}>Clear</button>
        </div>
      )}
    </>
  );

  const filterbar = (
    <div className="filterbar">
      {wide && (
        <div className="filtergroup" role="group" aria-label="Sort and filter exercises">
          <div className="filterfields" id="filter-fields">
            <label className="field">Sort by muscle
              <select value={filter.muscle} onChange={e => setFilter({ muscle: e.target.value })}>
                <option value="">Program order</option>
                {M_KEYS.map(k => <option key={k} value={k}>{MUSCLES[k].n}</option>)}
              </select>
            </label>
            <label className="field">Equipment
              <select value={filter.eq} onChange={e => setFilter({ eq: e.target.value })}>
                <option value="">All equipment</option>
                {eqOptions(cfg).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </label>
            {(filtering || sorting) && <button type="button" className="btn sm ghost" onClick={clearFilter}>Clear</button>}
          </div>
        </div>
      )}
      <InjurySwitch />
      {wide && filtering && <span className="note" role="status">Showing {slots.filter(s => matchesFilter(cfg, s, { eq: filter.eq })).length} of {slots.length} cards</span>}
      {wide && sorting && <span className="note" role="status">Cards that train {muscleName.toLowerCase()} are listed first in each day.</span>}
    </div>
  );

  return (
    <div className="boardroot" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {wide ? (
        <>
          {/* One card (WeekSection.css): the week switcher with the program switch, mode menu and body weight on the first row, the sort and filter row under a hairline. The notices sit under it. */}
          <div className="wsec">
            <div className="weekbar wsec-top">
              {weekNav}
              {addDay !== null && <AddMenu weekday={addDay} />}
              <div className="wsec-end">
                <ProgramSwitch />
                <ModeSelect />
                <BodyWeightRow draft={bodyWeight} />
              </div>
            </div>
            {filterbar}
          </div>
          {missingNotice}
          {notices}
          {firstRun}
        </>
      ) : (
        <>
          {missingNotice}
          {firstRun}
          <WeekDayCard header={cardHead} under={<BodyWeightRow draft={bodyWeight} />} tabs={tabs} selected={String(day)} idPrefix="daytab-" controls={id => `col-${id}`} onPick={id => st.setMDay(Number(id))} afterClick={() => window.scrollTo({ top: 0, behavior: motionOK() ? 'auto' : 'instant' })}>{weekRow}</WeekDayCard>
          {notices}
        </>
      )}

      <div className="board">
        {DAYS.map(d => {
          const pd = dayAt(week, d); // the program day shown here; null for the rest day
          if (pd == null) return (
            <section key={d} id={`col-${d}`} aria-labelledby={`colh-${d} colsub-${d}`} className={`col rest complete${d === day ? ' sel' : ''}${swapFlash?.includes(d) ? ' swapped' : ''}`}>
              {swapFrom(swapFlash, d)}
              <div className="colhead"><div className="daytitle"><h3 id={`colh-${d}`}>Day {d}</h3><div className="sub" id={`colsub-${d}`}>Rest day</div><DayDate date={restDates[d]} restDay={d} /></div><SwapArrows d={d} /><label className="restchk"><span className="cond" aria-hidden="true">Rest</span><input type="checkbox" className="chk" id={`rest-${d}`} aria-label={`Rest day, Day ${d}`} checked onChange={() => tickRest(d)} /></label></div>
              <StretchDay col={d} part="pre" sx={sx} wide={wide} drawn={dayDrawn(d)} />
              {cols[d].length > 0 ? (
                <>
                  <div className="notice">Day {d} has exercises. Untick Rest day to train them normally.</div>
                  {dayDrawn(d) && shown(cols[d]).map(s => <Card key={s.id} s={s} onDragStart={onDragStart} onDragEnd={onDragEnd} dragging={dragId === s.id} />)}
                </>
              ) : <p className="note">Your workouts moved one day later. Untick to put them back.</p>}
              <StretchDay col={d} part="post" sx={sx} wide={wide} drawn={dayDrawn(d)} long={false} />
            </section>
          );
          const dayDef = prog.days[pd - 1];
          const list = cols[d];
          const date = dayDate(list, logs, wk, week);
          const t = tally(list, week);
          const count = wide ? <span>{t.done}/{t.total} exercises</span> : null; // the phone's day tabs already show it
          // Unfinished cards first (grouped by section); done and skipped ones drop to the bottom.
          const vis = shown(list);
          const drawn = dayDrawn(d); // a day that has not drawn yet keeps its header and no cards
          const open = drawn ? vis.filter(s => isOpen(s, week)) : [];
          const finished = drawn ? [...vis.filter(s => !isOpen(s, week) && !isSkipped(s, week)), ...vis.filter(s => isSkipped(s, week))] : [];
          const ft = tally(finished, week); // counts the cards under the header (the day's own count ignores the filter)
          return (
            <section
              key={d} id={`col-${d}`} aria-labelledby={`colh-${d}`}
              className={`col${t.full ? ' complete' : ''}${d === day ? ' sel' : ''}${overDay === d ? ' over' : ''}${swapFlash?.includes(d) ? ' swapped' : ''}`}
              onDragOver={e => { if (!dragId) return; e.preventDefault(); setOverDay(d); }}
              onDrop={e => { if (!dragId) return; e.preventDefault(); const id = dragId; onDragEnd(); if (id.startsWith('exp:')) st.addToDay(id.slice(4), d); else st.moveSlot(id, d); }}
            >
              {swapFrom(swapFlash, d)}
              <div className="colhead">
                <input type="checkbox" className="chk" id={`day-${d}`} checked={t.full} aria-label={`Mark all of Day ${d} done`}
                  onChange={e => st.checkDay(d, e.target.checked)} />
                <div className="daytitle">
                  <h3 id={`colh-${d}`} tabIndex={-1}>{dayTitle(dayDef, d)}</h3>
                  <DayDate date={date} />
                  {dayDef.sub && <div className="sub">{dayDef.sub}</div>}
                </div>
                <SwapArrows d={d} />
                <label className="restchk"><span className="cond" aria-hidden="true">Rest</span><input type="checkbox" className="chk" id={`rest-${d}`} aria-label={`Rest day, Day ${d}`} checked={false} onChange={() => tickRest(d)} /></label>
              </div>
              <StretchDay col={d} part="pre" sx={sx} wide={wide} drawn={drawn} />
              {filtering && vis.length === 0 && <p className="note">Nothing here matches the filter.</p>}
              {open.map((s, i) => {
                const sec = headOf(s, pd);
                const newSec = i === 0 || sec !== headOf(open[i - 1], pd);
                return (
                  <Fragment key={s.id}>
                    {newSec && <div className={`sect${i === 0 && wide ? ' withcount' : ''}`}>{sec}{i === 0 && count}</div>}
                    <Card s={s} onDragStart={onDragStart} onDragEnd={onDragEnd} dragging={dragId === s.id} />
                  </Fragment>
                );
              })}
              {!open.length && wide && finished.length > 0 && <div className="sect withcount"><span aria-hidden="true" />{count}</div>}
              {finished.length > 0 && <FinishedGroup day={d} cards={finished} tally={ft} />}
              <StretchDay col={d} part="post" sx={sx} wide={wide} drawn={drawn} long={vis.length > LONG_DAY} />
            </section>
          );
        })}
      </div>
      <Experiments onDragStart={onDragStart} onDragEnd={onDragEnd} />
      <StretchExperiments day={stretchDay} />
    </div>
  );
}
