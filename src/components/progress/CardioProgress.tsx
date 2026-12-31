import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { useFiltered } from './useFiltered.js';
import { useToday } from '../../store/useToday.js';
import { exInfo } from '../../lib/data.js';
import { cardioRxOf, maxHrOf, zoneOfRx } from '../../lib/cardioZones.js';
import { cardioProgressOf } from '../../lib/cardioProgress.js';
import { fmtShort, parseDate } from '../../shared/dates.js';
import LineChart from '../LineChart.js';
import './CardioProgress.css';

const asEntries = (pts: { d: string; v: number }[], places = 2) => pts.map(p => ({ d: p.d, w: Math.round(p.v * 10 ** places) / 10 ** places, ph: null }));

// The Cardio section of Progress (brief cardio-logging): minutes per week, then for each cardio exercise its pace per km (only with a distance), its heart rate at the same effort
// (only with a heart rate) and its last few sessions. A chart with nothing to draw is not shown, and the whole section is not drawn until a cardio session exists.
export default function CardioProgress() {
  const logs = useAppStore(s => s.logs); const cfg = useAppStore(s => s.cfg);
  const today = useToday(s => s.today);
  const programs = useAppStore(s => s.programs); const week = useAppStore(s => s.week);
  const view = useMemo(() => cardioProgressOf(logs, today, ex => exInfo(cfg, ex).n, { max: maxHrOf(cfg, logs).max, zoneOf: ex => zoneOfRx(cardioRxOf(cfg, programs, logs, ex, week)) }), [logs, cfg, today, programs, week]);
  const picked = useAppStore(s => s.bodySel) != null; // a muscle picked on the map filters the lists: the Cardio section follows it (the weekly total is every cardio exercise's, so it waits for the filter to clear)
  const keep = useFiltered(view ? view.exercises.map(e => e.ex) : []);
  if (!view) return null;
  const exercises = view.exercises.filter(e => keep.includes(e.ex));
  if (picked && !exercises.length) return null;
  return (
    <section className="panel cardioprog" aria-labelledby="cardioprog-h">
      <h2 id="cardioprog-h">Cardio</h2>
      {!picked && view.weeks.length > 0 && (
        <div className="cp-block">
          <h3>Minutes per week</h3>
          <LineChart entries={asEntries(view.weeks, 1)} height={140} label="Cardio minutes per week" unit="min" empty="Two weeks with cardio show a trend." />
        </div>
      )}
      {exercises.map(e => (
        <div className="cp-block" key={e.ex}>
          <h3>{e.name}<small> · {e.sessions} {e.sessions === 1 ? 'session' : 'sessions'}</small></h3>
          {e.zone && <>
            <p className="cp-zone"><b>In Zone {e.zone.zone} for {e.zone.inZone} of {e.zone.judged} {e.zone.judged === 1 ? 'session' : 'sessions'}</b> <span className="note">(from each average heart rate, against today's target)</span></p>
            <LineChart entries={asEntries(e.zone.share, 0)} height={96} label={`${e.name} share of recent sessions in Zone ${e.zone.zone}`} unit="%" empty="Two sessions with a heart rate show the in-zone trend." />
          </>}
          {e.pace.length > 0 && <>
            <p className="note">Pace, minutes per km (lower is faster)</p>
            <LineChart entries={asEntries(e.pace)} height={120} label={`${e.name} pace`} unit="min/km" empty="Two sessions with a distance show the pace trend." />
          </>}
          {e.heartRate.length > 0 && e.heartRateEffort != null && <>
            <p className="note">Average heart rate at effort {e.heartRateEffort} (lower at the same effort is fitter)</p>
            <LineChart entries={asEntries(e.heartRate, 0)} height={120} label={`${e.name} heart rate at effort ${e.heartRateEffort}`} unit="bpm" empty="Two sessions at this effort with a heart rate show the trend." />
          </>}
          <ul className="cp-recent" aria-label={`Recent ${e.name} sessions`}>
            {e.recent.map(r => <li key={r.d + r.line}><span>{fmtShort(parseDate(r.d))}</span><b>{r.line}</b></li>)}
          </ul>
        </div>
      ))}
    </section>
  );
}
