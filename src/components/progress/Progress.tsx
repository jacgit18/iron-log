import type { PhaseKey } from '../../types.ts';
import { useEffect, useMemo } from 'react';
import { withoutSkipMarks } from '../../lib/skipMark.js';
import { skipSummary, skipSummaryLine } from '../../lib/skipSummary.js';
import { withoutCardio } from '../../lib/cardio.js';
import { useAppStore } from '../../store/useAppStore.js';
import EmptyState from '../EmptyState.jsx';
import Icon from '../Icon.jsx';
import { useToday } from '../../store/useToday.js';
import { PHASES, exInfo } from '../../lib/data.js';
import { fmtShort, weekStartOf, ymd } from '../../shared/dates.js';
import { newestFirst } from '../../lib/exerciseOrder.js';
import { DEFAULT_LIFT_SORT, LIFT_SORTS, sortLiftIds } from '../../lib/liftSort.js';
import { useSortChoice } from '../useSortChoice.js';
import SortControl from '../SortControl.jsx';
import { describe, stallOf, backoffOf } from '../../lib/logic.js';
import { WEEK_GOAL_DAYS } from '../../lib/trends.js';
import { historyRows } from '../../lib/historyRows.js';
import FreqGoals from './FreqGoals.jsx';
import GoalsPanel from './GoalsPanel.jsx';
import { TodoGoalsPanel } from './TodoGoals.jsx';
import Trends from './Trends.jsx';
import Muscles from '../muscles/Muscles.jsx';
import LineChart from '../LineChart.js';
import { liftGoalsStatus, liftGoalNote } from '../../lib/liftGoal.js';
import { ExerciseRows, GoalRows, MuscleChip } from './MuscleLists.jsx';
import { pageOf } from '../../lib/route.js';
import { goUp, navigate, useRoutePath } from '../useRoute.js';
import { useFiltered } from './useFiltered.js';
import { goalCounts } from '../../lib/todoGoals.js';
import { hasProgressData } from '../../lib/progressPage.js';
import CardioProgress from './CardioProgress.jsx';
import OnePage from './OnePage.jsx';
import { useOnePage } from './useOnePage.js';
import './Hub.css';
import './Progress.css';

function History({ weeks: maxWeeks = 12, more }: { weeks?: number; more?: () => void }) {
  const cfg = useAppStore(s => s.cfg); const programs = useAppStore(s => s.programs);
  const weekHist = useAppStore(s => s.weekHist); const loading = useAppStore(s => s.historyLoading); const failed = useAppStore(s => s.historyFailed);
  const week = useAppStore(s => s.week); const wk = useAppStore(s => s.weekKey());
  const today = useToday(s => s.today);
  if (!weekHist && loading) return <section className="panel"><h2>Weekly history</h2><p>Loading…</p></section>;

  const { rows, summary, note } = historyRows(cfg, programs, weekHist, week, wk, today, maxWeeks, failed);

  return (
    <section className="panel hist-panel">
      <div className="inline spread">
        <h2>Weekly history</h2>
        {summary && <span className="note">Goal {WEEK_GOAL_DAYS} days a week · met in {summary.met} of {summary.pastCount} past week{summary.pastCount > 1 ? 's' : ''} · average {summary.mean} days{summary.perDay != null && <> · {summary.perDay.toFixed(1)} exercises per training day</>}</span>}
      </div>
      {note && <p className="note">{note}</p>}
      <div className="weeks">
        {rows.map(r => r.unread ? (
          <div className="wkrow unread" key={r.key}>
            <span className="wkdate">{fmtShort(r.start)}{r.isNow && <> <small>this week</small></>}</span>
            <span aria-hidden="true" />
            <span className="wkread" role="img" aria-label={r.label}><span aria-hidden="true">–</span> not read</span>
          </div>
        ) : (
          <div className="wkrow" key={r.key}>
            <span className="wkdate">{fmtShort(r.start)}{r.isNow && <> <small>this week</small></>}</span>
            <span className="pill">{r.pk}</span>
            <span className="cells" role="img" aria-label={r.label}>
              {r.days.map((x, i) => <i key={i} className={`c${x}`} />)}
            </span>
            <span className="wknum"><b>{r.full}</b>/{WEEK_GOAL_DAYS} days{r.full >= WEEK_GOAL_DAYS ? ' · goal met' : ''} · {r.ex}/{r.total}</span>
          </div>
        ))}
      </div>
      {more && <button type="button" className="btn sm" onClick={more}>All 12 weeks</button>}
      <p className="note" aria-hidden="true"><i className="cleg c2" /> complete <i className="cleg c1" /> partly done <i className="cleg c0" /> not started</p>
    </section>
  );
}

export function LiftList({ byMuscle = false }: { byMuscle?: boolean }) {
  const cfg = useAppStore(s => s.cfg); const allLogs = useAppStore(s => s.logs);
  const logs = useMemo(() => withoutCardio(withoutSkipMarks(allLogs)), [allLogs]); // a skipped exercise is not a session: its Skipped entry stays out of Last, Sessions and the list
  const openModal = useAppStore(s => s.openModal);
  const body = useAppStore(s => s.body);
  const today = useToday(s => s.today);
  const [sort, setSort] = useSortChoice('lifts', LIFT_SORTS, DEFAULT_LIFT_SORT);
  const nameOf = (id: string) => exInfo(cfg, id).n;
  const phasesOf = (id: string) => [...new Set(logs[id].map(e => e.ph || null))];
  const needsAttention = (id: string) => phasesOf(id).some(p => backoffOf(cfg, logs, { ex: id }, p) || stallOf(cfg, logs, id, p));
  const kept = useFiltered(Object.keys(logs)); // the muscle picked on the map, when the list sits under it (Progress on one page)
  const ids = sortLiftIds(newestFirst(byMuscle ? kept : Object.keys(logs), logs, nameOf), sort, nameOf, needsAttention); // only the Stalled first sort calls needsAttention, once per lift
  if (!ids.length && byMuscle && Object.keys(logs).length) return <EmptyState>Nothing logged for this muscle yet.</EmptyState>;
  if (!ids.length) return <EmptyState>No sessions logged yet. Tap <b>Log</b> on any exercise card to record weight, sets and reps.</EmptyState>;
  return (
    <>
      {ids.length > 1 && <div className="inline"><SortControl options={LIFT_SORTS} value={sort} onChange={setSort} /></div>}
      <div className="plist">
        {ids.map(id => {
          const L = logs[id], last = L[L.length - 1];
          const ws = L.filter(e => (e.ph || null) === (last.ph || null)).map(e => Number(e.w)).filter(n => !isNaN(n) && n > 0);
          const best = ws.length ? Math.max(...ws) : null;
          const phName = last.ph ? PHASES[last.ph].label : 'No phase';
          const phs = [...new Set(L.map(e => e.ph || null))]; const multi = phs.length > 1;
          const skipLine = skipSummaryLine(skipSummary(allLogs[id] || [], ymd(weekStartOf(today)))); // one muted line, only when skipped in 2 or more of the last 8 weeks
          const goals = liftGoalsStatus(cfg, id, L, today, undefined, body);
          const label = (p: PhaseKey | null) => (p ? PHASES[p as PhaseKey].label : 'No phase');
          const backoff = phs.filter(p => backoffOf(cfg, logs, { ex: id }, p));
          const stalled = phs.filter(p => !backoff.includes(p) && stallOf(cfg, logs, id, p)).map(label);
          return (
            <button type="button" className="pcard" key={id} onClick={() => openModal({ type: 'detail', exId: id })}>
              <h3>{exInfo(cfg, id).n}</h3>
              <div className="pstats">
                <span>Last <b>{describe(last)}</b>{last.auto && ' (from check-off)'}</span>
                {best != null && <span>Best{multi ? ` ${phName.toLowerCase()}` : ''} <b>{best} lb</b></span>}
                <span>Sessions <b>{L.length}</b></span>
              </div>
              {skipLine && <span className="note">{skipLine}</span>}
              {goals.map(g => <span key={g.key} className={`note${g.reached ? ' goalmet' : ''}`}>{liftGoalNote(g)}</span>)}
              {backoff.length > 0 && <span className="stall">Back off{multi ? ` (${backoff.map(label).join(', ')})` : ''} · fell short 2 sessions in a row</span>}
              {stalled.length > 0 && <span className="stall">Stalled{multi ? ` (${stalled.join(', ')})` : ''} · no gain in 3 weeks</span>}
              {!multi && <span className="note"><span className="dot" data-p={last.ph || ''} /> {phName} trend</span>}
              <LineChart entries={L} height={110} byPhase={multi} />
            </button>
          );
        })}
      </div>
    </>
  );
}

// The summary cards, or one tile when there is nothing to chart. Subscribes here so the hub on a phone does not re-render on every logged set.
function Overview() {
  const logs = useAppStore(s => s.logs); const bodyCount = useAppStore(s => s.body.length);
  return hasProgressData(logs, bodyCount) ? <Trends /> : <EmptyState>Nothing to chart yet. Log a lift on the Board and your weeks, charts and bests fill this page.</EmptyState>;
}

function ProgressMain() {
  const weekHist = useAppStore(s => s.weekHist); const loading = useAppStore(s => s.historyLoading);
  const loadHistory = useAppStore(s => s.loadHistory);
  const storeMode = useAppStore(s => s.storeMode); // history waits until the data source is known
  useEffect(() => { if (!weekHist && !loading && storeMode !== 'loading') loadHistory(); }, [weekHist, loading, storeMode, loadHistory]);
  type Page = 'goals' | 'todo' | 'hist' | 'freq' | 'lifts' | 'trends';
  // The open page is in the address (#/progress/trends): opening one adds a Back step, and a reload or a pasted address reopens it.
  const page = pageOf(useRoutePath(), 'progress') as Page | null;
  const setPage = (k: Page) => navigate(`progress/${k}`, 'push');
  // A muscle picked on the map filters the lists below it for this visit only.
  useEffect(() => () => useAppStore.getState().selectMuscle(null), []);
  const onePage = useOnePage();
  const todoOpen = useAppStore(s => goalCounts(s.cfg.goalList || []).open);
  useEffect(() => { if (!onePage) window.scrollTo(0, 0); }, [page, onePage]); // a sub-page opens at its top, and Back returns to the top of the hub
  // A wide screen: every section on one page, the same components the hub and its pages use. `progress/<page>` scrolls to its section (OnePage).
  if (onePage) return (
    <OnePage sections={{
      overview: <Overview />,
      history: <History />,
      muscles: <><Muscles /><MuscleChip /></>,
      goals: <GoalsPanel byMuscle />,
      todo: <TodoGoalsPanel />,
      lifts: <><h2 className="pone-h">Exercises</h2><LiftList byMuscle /><CardioProgress /></>,
      freq: <FreqGoals />,
      trends: <><h2 className="pone-h">Training trends</h2><Trends part="trends" /></>,
      body: <Trends part="body" />,
    }} />
  );
  if (page) return (
    <>
      <div className="hubback"><button type="button" className="btn sm" onClick={() => goUp('progress')}><Icon name="chevron-left" /> Progress</button></div>
      {page === 'goals' && <GoalsPanel />}
      {page === 'todo' && <TodoGoalsPanel />}
      {page === 'hist' && <History />}
      {page === 'freq' && <FreqGoals />}
      {page === 'lifts' && <><LiftList /><CardioProgress /></>}
      {page === 'trends' && <Trends part="trends" />}
    </>
  );
  const tile = (k: Page, t: string, note: string) => (
    <button type="button" className="hubtile" onClick={() => setPage(k)}>
      <span className="ht"><b>{t}</b><span className="note">{note}</span></span><span className="chev"><Icon name="chevron-right" /></span>
    </button>
  );
  return (
    <>
      <Trends />
      <History weeks={6} more={() => setPage('hist')} />
      <Muscles />
      <MuscleChip />
      <GoalRows onAll={() => setPage('goals')} />
      <ExerciseRows onAll={() => setPage('lifts')} />
      <CardioProgress />
      <Trends part="body" />
      <div className="hubtiles">
        {tile('todo', 'To-do goals', `${todoOpen} open`)}
        {tile('freq', 'Frequency goals', 'Times per week for each exercise')}
        {tile('trends', 'Training trends', 'Sets, volume, bests · all lifts together')}
      </div>
    </>
  );
}

// One page: summary, recent weeks, then a tile for each section.
export default function Progress() {
  return <ProgressMain />;
}
