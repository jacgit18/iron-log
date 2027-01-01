import './LogSheet.css';
import type { EquipmentId, LogEntry, LogSet, PhaseKey } from '../../types.ts';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import { entryId } from '../../lib/entryMerge.js';
import { PHASES, LIFT_PH_KEYS, exInfo } from '../../lib/data.js';
import { ymd, parseDate, fmtShort } from '../../shared/dates.js';
import {
  phaseOf, isItemDone, isItemSkipped, isSkipped, isTimed, targetOf, rxOf, lastSession, describe, volText, isPaired, planRows, setsOfEntry, summarizeSets, defaultLogDate, defaultStep,
} from '../../lib/logic.js';
import Icon from '../Icon.jsx';
import EditEntry from './EditEntry.jsx';
import { NewCardioLog } from './CardioLog.jsx';
import { cardioLine, isCardioEntry } from '../../lib/cardio.js';
import { cardioRxOf, maxHrOf, sessionVerdict, zoneOfRx } from '../../lib/cardioZones.js';
import EquipmentField from '../EquipmentField.jsx';
import StepField from '../StepField.jsx';
import MaxField, { AboveMax } from '../MaxField.jsx';
import Kg, { KgAfter } from '../Kg.jsx';
import Sheet from '../Sheet.jsx';
import { liftGoalsStatus, liftGoalNote } from '../../lib/liftGoal.js';
import { otherPhaseHint } from '../../lib/phaseHint.js';
import { stepText } from '../../lib/weightStep.js';
import { aboveMax, maxText, parseMax, raisedMax } from '../../lib/machineMax.js';
import { checkLogSetup, type SetupField } from '../../lib/logSetup.js';
import { editModeText, sheetEntryFor } from '../../lib/loggedEntry.js';
import { setError } from '../../shared/validate.js';
import { selectOnFocus, advanceOnEnter, cellHint } from '../../lib/setCells.js';
import './SetRows.css';

// Where each checked setup field is inside the fold, to go to the one that failed.
const SETUP_INPUT: Record<SetupField, string> = { url: 'input[type=url]', step: '.stepfield input', max: '#f-max' };

// Older entries in a timed phase may hold reps (Mobility was counted in reps before), so each side falls back to the other.
const toRow = (x: LogSet, iso: boolean) => ({ w: x.w ?? '', r: (iso ? x.sec ?? x.r : x.r ?? x.sec) ?? '', tw: false, tr: false });
const num = (v: string | number) => (v === '' ? null : Number(v));

function NewLogForm({ slotId, idx }: { slotId: string; idx: number }) {
  const cfg = useAppStore(s => s.cfg); const body = useAppStore(s => s.body);
  const week = useAppStore(s => s.week);
  const logs = useAppStore(s => s.logs);
  const weekStart = useAppStore(s => s.weekStart);
  const today = useToday(s => s.today);
  const st = useAppStore.getState();
  const s = st.slotById(slotId)!; // the sheet only opens for a card that exists
  const it = s.items[idx]; const ex = exInfo(cfg, it.ex);
  const ph0 = phaseOf(cfg, week, s, idx);

  const [ph, setPh] = useState(ph0 || '');
  const [rm, setRm] = useState<number | string>(cfg.rm[it.ex] ?? '');
  const [date, setDate] = useState(() => defaultLogDate(weekStart));
  const [rows, setRows] = useState(() => planRows(cfg, logs, it, ph0).map(x => toRow(x, isTimed(ph0))));
  const [note, setNote] = useState('');
  const [eq, setEq] = useState<EquipmentId | ''>(ex.eq || '');
  const [url, setUrl] = useState(ex.url || '');
  const [stepTxt, setStepTxt] = useState(() => stepText(ex.step));
  const [maxTxt, setMaxTxt] = useState(() => maxText(ex.max));
  const [makeDefault, setMakeDefault] = useState(false);
  const [makeExDefault, setMakeExDefault] = useState(false);
  const [done, setDone] = useState(true);
  const [err, setErr] = useState('');
  const [setup, setSetup] = useState(false); // the Exercise setup fold: closed each time the sheet opens
  const setupRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  useEffect(() => { firstRef.current?.focus(); }, []);

  const phv = (ph || null) as PhaseKey | null; const iso = isTimed(phv);
  const t = targetOf(cfg, logs, it, phv);
  const rx = rxOf(cfg, it, phv);
  const last = lastSession(logs, it.ex, phv);
  const otherHint = otherPhaseHint(logs[it.ex], phv);
  const hist = (logs[it.ex] || []).slice(-6).reverse();
  const goals = liftGoalsStatus(cfg, it.ex, logs[it.ex], today, phv, body);

  const maxIn = parseMax(maxTxt); const over = aboveMax(rows.map(r => r.w), maxIn.ok ? maxIn.max : null); // a weight typed above the machine max: a note, never a block
  const changePhase = (v: PhaseKey | '') => { setPh(v); const p = v || null; setRows(planRows(cfg, logs, it, p).map(x => toRow(x, isTimed(p)))); };
  // Editing a set fills the same field in later sets, until those are edited themselves.
  const editCell = (i: number, k: string, v: string | boolean) => setRows(rs => rs.map((r, j) => {
    const touched = k === 'w' ? 'tw' : 'tr';
    if (j === i) return { ...r, [k]: v, [touched]: true };
    if (j > i && !r[touched]) return { ...r, [k]: v };
    return r;
  }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const sets = rows.map(r => ({ w: num(r.w), v: num(r.r) })).filter(x => x.w != null || x.v != null)
      .map(x => (iso ? { w: x.w, sec: x.v } : { w: x.w, r: x.v }));
    if (!sets.length) { setErr('Enter at least one set.'); return; }
    const bad = setError(sets, iso); if (bad) { setErr(bad); return; }
    const checked = checkLogSetup(url, stepTxt, maxTxt);
    if (!checked.ok) {
      flushSync(() => { setSetup(true); setErr(checked.msg); });
      setupRef.current?.querySelector<HTMLInputElement>(SETUP_INPUT[checked.field])?.focus();
      return;
    }
    const entry: LogEntry = { d: date || ymd(today), ph: phv, ...summarizeSets(sets, iso), slot: slotId, wk: st.weekKey() };
    if (note.trim()) entry.n = note.trim();
    const rmVal = rm === '' ? null : Number(rm);
    if (st.submitLog(slotId, idx, { entry, ph: phv, makeDefault, makeExDefault, rm: rmVal, done, eq, url, step: checked.step, max: checked.max })) st.closeModal();
  };

  return (
    <Sheet as="form" className="logsheet" noValidate onSubmit={submit}>
      <h2 className="cond">{ex.n}</h2>
      <div className="target">
        <span>Target<br /><b>{t.w != null ? <>{t.w} lb <KgAfter lb={t.w} /></> : (t.src || '—')}</b></span>
        <span>Prescription<br /><b>{rx || '—'}</b></span>
        {t.w != null && <span className="note self-end">{t.src}</span>}
        {otherHint && <span className="note self-end">{otherHint}</span>}
        {goals.map(g => <span key={g.key} className="note self-end">{liftGoalNote(g)}</span>)}
      </div>
      <div className="fields">
        <label className="field">Phase
          <select value={ph} onChange={e => changePhase(e.target.value as PhaseKey | '')}>
            {!ph0 && <option value="">None</option>}
            {LIFT_PH_KEYS.map(k => <option key={k} value={k}>{PHASES[k].label}</option>)}
          </select>
        </label>
        <label className="field">1RM (lb)
          <input type="number" inputMode="decimal" step="any" min="0" value={rm} placeholder="not set" onChange={e => setRm(e.target.value)} />
        </label>
        <label className="field">Date
          <input id="f-d" type="date" value={date} onChange={e => setDate(e.target.value)} />
        </label>
      </div>
      <div className="setbox">
        <div className="sethead"><span>Set</span><span>Weight (lb)</span><span /><span>{iso ? 'Hold (s)' : 'Reps'}</span></div>
        <div>
          {rows.map((r, i) => (
            <div className="setrow" key={i}>
              <span className="setn">{i + 1}</span>
              <span className="setw">
                <input ref={i === 0 ? firstRef : null} type="number" inputMode="decimal" step="any" min="0" value={r.w} placeholder="bodyweight"
                  aria-label={`Set ${i + 1} weight in lb`} enterKeyHint={cellHint(false)} onFocus={selectOnFocus} onKeyDown={advanceOnEnter} onChange={e => editCell(i, 'w', e.target.value)} />
                <Kg lb={r.w} />
              </span>
              <span className="setx">×</span>
              <input type="number" inputMode="numeric" step="any" min="0" value={r.r}
                aria-label={`Set ${i + 1} ${iso ? 'hold in seconds' : 'reps'}`} enterKeyHint={cellHint(i === rows.length - 1)} onFocus={selectOnFocus} onKeyDown={advanceOnEnter} onChange={e => editCell(i, 'r', e.target.value)} />
            </div>
          ))}
        </div>
        <div className="setbtns">
          <button type="button" className="btn sm" onClick={() => setRows(rs => [...rs, { ...(rs[rs.length - 1] || { w: '', r: '' }), tw: false, tr: false }])}>Add set</button>
          <button type="button" className="btn sm ghost" onClick={() => setRows(rs => (rs.length > 1 ? rs.slice(0, -1) : rs))}>− Set</button>
          <span className="note">Change set 1 and the sets below follow, until you edit them.</span>
        </div>
        {last && (
          <button type="button" className="btn filllast"
            onClick={() => setRows(setsOfEntry(last).map(x => toRow(x, iso)))}>Fill last: {describe(last)}</button>
        )}
        {maxIn.ok && maxIn.max != null && over != null && <AboveMax max={maxIn.max} weight={raisedMax(over)} onRaise={() => setMaxTxt(String(raisedMax(over)))} />}
      </div>
      <label className="field">Note
        <input type="text" value={note} placeholder="Form, how it felt, equipment" onChange={e => setNote(e.target.value)} />
      </label>
      <button type="button" className="btn logfold" aria-expanded={setup} aria-controls="log-setup" onClick={() => setSetup(o => !o)}>
        <span>Exercise setup</span> <span className="note">video, equipment, step, max</span>
        <Icon name={setup ? 'chevron-up' : 'chevron-down'} />
      </button>
      <div id="log-setup" className="logsetup" ref={setupRef} hidden={!setup}>
        <label className="field">Video link (optional)
          <input type="url" value={url} placeholder="https://" onChange={e => setUrl(e.target.value)} />
          <span className="note">Saved for {ex.n} on every day and every week.</span>
        </label>
        <EquipmentField cfg={cfg} value={eq} onChange={setEq}>
          <span className="note">Changing it updates {ex.n} everywhere.</span>
        </EquipmentField>
        <StepField value={stepTxt} onChange={setStepTxt} placeholder={`Default: ${defaultStep(t.w ?? 0)} lb`}>
          <span className="note">How much the suggested weight goes up by. Saved for {ex.n} on every day and every week.</span>
        </StepField>
        <MaxField value={maxTxt} onChange={setMaxTxt}>
          <span className="note">Weight suggestions stop here. Leave empty if there is no limit. Saved for {ex.n} on every day and every week.</span>
        </MaxField>
        {!s.experiment && <label className="inline"><input type="checkbox" checked={makeDefault} onChange={e => setMakeDefault(e.target.checked)} /> Make this phase the default for this slot</label>}
        <label className="inline"><input type="checkbox" checked={makeExDefault} onChange={e => setMakeExDefault(e.target.checked)} /> Make this phase the default for {ex.n} on cards with no phase of their own</label>
      </div>
      <label className="inline"><input type="checkbox" checked={done} onChange={e => setDone(e.target.checked)} /> {isPaired(s) ? 'Check off this exercise' : 'Check off the card'}</label>
      <RecentTable entries={hist} exId={it.ex} />
      <div className="actions logbar">
        {err && <p className="note err" role="alert" id="log-err">{err}</p>}
        <button type="button" className="btn" onClick={st.closeModal}>Cancel</button>
        <button type="submit" className="btn primary">Save set</button>
      </div>
    </Sheet>
  );
}

// brief cardio-zones: a session's line with its In zone / Above / Below chip, judged against the exercise's target as it reads today.
function useCardioZoneLine(exId: string): (e: LogEntry) => string {
  const cfg = useAppStore(s => s.cfg); const programs = useAppStore(s => s.programs); const logs = useAppStore(s => s.logs); const week = useAppStore(s => s.week);
  const zone = zoneOfRx(cardioRxOf(cfg, programs, logs, exId, week)); const max = zone == null ? null : maxHrOf(cfg, logs).max;
  return e => cardioLine(e, sessionVerdict(e, zone, max));
}

const recentOf = (entries: LogEntry[] | undefined) => (entries || []).slice(-6).reverse();

// With `onEdit` each date is a button that opens that session in the edit form (the Log sheet of a done or skipped card); `editingId` marks the open one.
function RecentTable({ entries, exId, onEdit, editingId }: { entries: LogEntry[]; exId: string; onEdit?: (e: LogEntry) => void; editingId?: string }) {
  const zl = useCardioZoneLine(exId);
  if (!entries.length) return null;
  return (
    <div className="hist-box">
      <div className="sect sect-tight">Recent</div>
      <table className="hist hist-recent" role="table">
        <thead role="rowgroup"><tr role="row"><th role="columnheader">Date</th><th role="columnheader">Phase</th><th role="columnheader" className="num">Load</th><th role="columnheader" className="num">Sets</th></tr></thead>
        <tbody role="rowgroup">
          {entries.map((e, i) => (
            <tr role="row" key={i}>
              <td role="cell">{!onEdit ? fmtShort(parseDate(e.d)) : editingId === entryId(e)
                ? <>{fmtShort(parseDate(e.d))} · Editing</>
                : <button type="button" className="btn sm ghost" aria-label={`${fmtShort(parseDate(e.d))} · Edit entry`} onClick={() => onEdit(e)}>{fmtShort(parseDate(e.d))} · Edit</button>}</td>
              <td role="cell">{e.ph ? PHASES[e.ph].label : '—'}</td>
              <td role="cell" className="num">{isCardioEntry(e) ? '—' : e.w != null && (e.w as unknown) !== '' ? <>{e.w} lb <KgAfter lb={e.w} /></> : 'Bodyweight'}</td>
              <td role="cell" className="num">{isCardioEntry(e) ? zl(e) : volText(e)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// A checked-off or skipped card whose session is logged: the numbers can be corrected here, the way they can from Progress.
function LoggedView({ slotId, idx, entry, skipped }: { slotId: string; idx: number; entry: LogEntry; skipped: boolean }) {
  const cfg = useAppStore(s => s.cfg);
  const logs = useAppStore(s => s.logs);
  const st = useAppStore.getState();
  const s = st.slotById(slotId)!;
  const it = s.items[idx]; const ex = exInfo(cfg, it.ex);
  const [shown, setShown] = useState(entry); // the session in the form: this card's, or one picked from Recent
  const mine = entryId(shown) === entryId(entry);
  const zl = useCardioZoneLine(it.ex);
  return (
    <Sheet>
      {!skipped && <div className="editbanner"><Icon name="edit" /><b>Edit mode</b><span>{editModeText(fmtShort(parseDate(shown.d)))}</span></div>}
      <div className="loggedhead">
        <h2 className="cond">{ex.n}</h2>
        <span className="loggedchip"><Icon name="check" />Logged</span>
      </div>
      <p className="loggedsum">{fmtShort(parseDate(shown.d))} · {shown.ph ? PHASES[shown.ph].label : 'No phase'} · {isCardioEntry(shown) ? zl(shown) : describe(shown)}{mine && skipped ? ' · Skipped this week' : ''}</p>
      <EditEntry key={entryId(shown)} exId={it.ex} entry={shown} onDone={st.closeModal} cancelLabel={skipped ? 'Close' : 'Cancel'}
        footer={!mine ? undefined : skipped
          ? <button type="button" className="btn sm ghost mr-auto" onClick={() => { if (isItemSkipped(s, idx, st.week)) st.skipItem(slotId, idx); else st.skipCard(slotId); st.checkItem(slotId, idx, true); st.closeModal(); }}>Undo skip</button>
          : <button type="button" className="btn sm ghost mr-auto" onClick={() => { st.checkItem(slotId, idx, false); st.closeModal(); }}>Uncheck and remove</button>} />
      <RecentTable entries={recentOf(logs[it.ex])} exId={it.ex} onEdit={setShown} editingId={entryId(shown)} />
    </Sheet>
  );
}

// The Log button: a blank form for a card that is not logged yet, the logged session to edit once it is (also when the card was skipped after).
export default function LogSheet({ slotId, idx }: { slotId: string; idx: number }) {
  const week = useAppStore(s => s.week);
  const wk = useAppStore(s => s.weekKey());
  const logs = useAppStore(s => s.logs);
  const s = useAppStore.getState().slotById(slotId)!;
  // A skipped exercise is not done, but a session logged for it this week is still there to correct (planned check-off entries go with the skip).
  const skipped = isSkipped(s, week) || isItemSkipped(s, idx, week);
  const entry = sheetEntryFor(logs[s.items[idx].ex], slotId, wk, isItemDone(s, idx, week), skipped);
  if (entry) return <LoggedView slotId={slotId} idx={idx} entry={entry} skipped={skipped} />;
  return phaseOf(useAppStore.getState().cfg, week, s, idx) === 'cardio' ? <NewCardioLog slotId={slotId} idx={idx} /> : <NewLogForm slotId={slotId} idx={idx} />;
}
