import type { LogEntry } from '../../types.ts';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import { exInfo } from '../../lib/data.js';
import { phaseOf, rxOf, defaultLogDate, isPaired } from '../../lib/logic.js';
import { ymd } from '../../shared/dates.js';
import { parseCardioRx } from '../../lib/cardio.js';
import { cardioRxOf, maxHrOf, zoneOfRx } from '../../lib/cardioZones.js';
import { cardioFieldsOf, parseCardioFields, type CardioFields } from '../../lib/cardioForm.js';
import Sheet from '../Sheet.jsx';
import CardioBody from './CardioBody.jsx';

// The Log sheet for a Cardio exercise (brief cardio-logging, ADR 182): the same sheet and the same save (`submitLog`), with the Cardio body in place of the weight and reps rows.
export function NewCardioLog({ slotId, idx }: { slotId: string; idx: number }) {
  const cfg = useAppStore(s => s.cfg); const week = useAppStore(s => s.week); const weekStart = useAppStore(s => s.weekStart);
  const today = useToday(s => s.today);
  const st = useAppStore.getState();
  const s = st.slotById(slotId)!; const it = s.items[idx]!; const ex = exInfo(cfg, it.ex);
  const rx = rxOf(cfg, it, phaseOf(cfg, week, s, idx));
  const [f, setF] = useState<CardioFields>(() => cardioFieldsOf(null, parseCardioRx(rx)));
  const zn = zoneOfRx(rx); const logs = useAppStore(x => x.logs);
  const [date, setDate] = useState(() => defaultLogDate(weekStart));
  const [note, setNote] = useState('');
  const [done, setDone] = useState(true);
  const [err, setErr] = useState('');
  const firstRef = useRef<HTMLInputElement>(null);
  useEffect(() => { firstRef.current?.focus(); }, []);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = parseCardioFields(f); if (!r.ok) { setErr(r.error); return; }
    const entry: LogEntry = { d: date || ymd(today), ph: 'cardio', w: null, s: 1, sec: r.sec, sets: [r.set], slot: slotId, wk: st.weekKey() };
    if (note.trim()) entry.n = note.trim();
    if (st.submitLog(slotId, idx, { entry, ph: 'cardio', makeDefault: false, makeExDefault: false, rm: undefined, done })) st.closeModal();
  };
  return (
    <Sheet as="form" noValidate onSubmit={submit}>
      <h2 className="cond">{ex.n}</h2>
      <div className="target"><span>Target<br /><b>{rx || '—'}</b></span></div>
      <label className="field">Date<input id="f-d" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <CardioBody value={f} onChange={p => setF(x => ({ ...x, ...p }))} firstRef={firstRef} zone={zn != null ? { zone: zn, max: maxHrOf(cfg, logs).max } : null} />
      <label className="field">Note<input type="text" value={note} placeholder="Route, how it felt" onChange={e => setNote(e.target.value)} /></label>
      <label className="inline"><input type="checkbox" checked={done} onChange={e => setDone(e.target.checked)} /> {isPaired(s) ? 'Check off this exercise' : 'Check off the card'}</label>
      {err && <p className="note err" role="alert" id="log-err">{err}</p>}
      <div className="actions">
        <button type="button" className="btn" onClick={st.closeModal}>Cancel</button>
        <button type="submit" className="btn primary">Save session</button>
      </div>
    </Sheet>
  );
}

// The edit form of a saved cardio session (Progress, or the Log sheet of a card already ticked): same fields, saved with `updateLog`.
export function EditCardioEntry({ exId, entry, onDone, cancelLabel = 'Cancel', footer, children }: { exId: string; entry: LogEntry; onDone: () => void; cancelLabel?: string; footer?: ReactNode; children?: ReactNode }) {
  const { updateLog } = useAppStore.getState();
  const [date, setDate] = useState(entry.d);
  const [note, setNote] = useState(entry.auto ? '' : entry.n || '');
  const [f, setF] = useState<CardioFields>(() => cardioFieldsOf(entry));
  const [err, setErr] = useState('');
  const cfg = useAppStore(x => x.cfg); const programs = useAppStore(x => x.programs); const logs = useAppStore(x => x.logs); const week = useAppStore(x => x.week);
  const zn = zoneOfRx(cardioRxOf(cfg, programs, logs, exId, week));
  const save = (e: FormEvent) => {
    e.preventDefault();
    const r = parseCardioFields(f); if (!r.ok) { setErr(r.error); return; }
    if (!date) { setErr('Pick a date.'); return; }
    const { w: _w, s: _s, r: _r, sec: _sec, sets: _sets, auto: _auto, n: _n, d: _d, ph: _p, ...rest } = entry;
    const next: LogEntry = { ...rest, d: date, ph: 'cardio', s: 1, sec: r.sec, sets: [r.set] };
    if (note.trim()) next.n = note.trim();
    updateLog(exId, entry, next); onDone();
  };
  return (
    <form className="setbox" noValidate onSubmit={save} aria-label="Edit session">
      <label className="field">Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <CardioBody value={f} onChange={p => setF(x => ({ ...x, ...p }))} zone={zn != null ? { zone: zn, max: maxHrOf(cfg, logs).max } : null} />
      <label className="field">Note<input type="text" value={note} onChange={e => setNote(e.target.value)} /></label>
      {children}
      {err && <p className="note err" role="alert">{err}</p>}
      <div className="actions">
        {footer}
        <button type="button" className="btn" onClick={onDone}>{cancelLabel}</button>
        <button type="submit" className="btn primary">Save changes</button>
      </div>
    </form>
  );
}
