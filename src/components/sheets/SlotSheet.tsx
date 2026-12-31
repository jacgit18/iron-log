import { useState, type FormEvent } from 'react';
import type { CatalogItem, Cfg, EquipmentId, SlotType, StretchStep } from '../../types.ts';
import type { PhaseChoice } from '../../store/types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { PHASES, PH_KEYS, exInfo, findExId } from '../../lib/data.js';
import { shownNote } from '../../lib/exerciseNote.js';
import { pickedChoice } from '../../lib/catalogExercise.js';
import { SECTIONS, blankItem } from '../../store/editorSlice.js';
import { DAYS, progName } from '../../lib/logic.js';
import Sheet from '../Sheet.jsx';
import ExerciseField from '../ExerciseField.jsx';
import { ProgressionBlock, type ProgressionValue } from '../StepRows.jsx';
import './SlotSheet.css';

// Weight stays a string while editing so "12." can be typed; saveSlot gets a number.
type ItemState = { ex: string; ph: PhaseChoice; w: string | number | null; bw: boolean; rx: string; note: string; nt?: boolean; cardioAt?: 'pre' | 'post'; nm: string; nu?: string; ne?: EquipmentId | ''; cat?: CatalogItem | null; prog?: StretchStep[]; progAt?: number; progErr?: string | null; progTouched?: boolean }; // nt: the Note field was typed in, so choosing another exercise leaves it alone
type SlotState = { id: string | null; sec: string; tier: string; type: SlotType; note: string; day: number; days: number[]; idx: number | null; target?: { key: string; day: number } | null; items: ItemState[] };

function ItemFields({ it, k, type, cfg, onChange }: { it: ItemState; k: number; type: SlotType; cfg: Cfg; onChange: (k: number, patch: Partial<ItemState>) => void }) {
  const up = (patch: Partial<ItemState>) => onChange(k, patch);
  const noteFor = (name: string) => { const id = findExId(cfg, name); return id ? shownNote(cfg, id) : ''; }; // an exercise's note shows as soon as it is picked
  const exId = findExId(cfg, it.nm); const cardio = (it.ph || (exId && cfg.exPh ? cfg.exPh[exId] : null)) === 'cardio'; // the phase on the card, else the exercise's default; a cardio exercise has no weight or reps: a target such as 30 min, and where it shows on the Board
  const legend = type === 'superset' ? (k ? 'B' : 'A') : type === 'either' ? (k ? 'Or' : 'Option 1') : 'Exercise';
  return (
    <fieldset className="edit-item">
      <legend>{legend}</legend>
      <ExerciseField cfg={cfg} id={`slot-ex-${k}`} filters name={it.nm} url={it.nu || ''} eq={it.ne || ''} onName={nm => up({ nm, ...(it.nt ? {} : { note: noteFor(nm) }), ...(() => { const id = findExId(cfg, nm); return id ? { cardioAt: exInfo(cfg, id).cardioAt === 'pre' ? 'pre' as const : 'post' as const } : {}; })() })} onUrl={nu => up({ nu })} onEq={ne => up({ ne: ne as EquipmentId | '' })} cat={it.cat} onCat={cat => up({ cat })} />
      <div className="fields">
        <label className="field">Program phase
          <select value={it.ph || ''} onChange={e => up({ ph: (e.target.value || null) as PhaseChoice })}>
            <option value="">None</option>
            {PH_KEYS.map(p => <option key={p} value={p}>{PHASES[p].label}</option>)}
          </select>
        </label>
        {!cardio && <label className="field">Weight (lb)
          <input type="number" inputMode="decimal" step="any" min="0" value={it.w ?? ''} placeholder="—" onChange={e => up({ w: e.target.value })} />
        </label>}
        {cardio
          ? <label className="field">Target<input id={`slot-rx-${k}`} value={it.rx} placeholder="30 min, effort 5 to 6" onChange={e => up({ rx: e.target.value })} /></label>
          : <label className="field">Sets × reps<input value={it.rx} placeholder="phase default" onChange={e => up({ rx: e.target.value })} /></label>}
      </div>
      {cardio && (
        <label className="field">Shows on the Board
          <select id={`slot-cardio-at-${k}`} value={it.cardioAt === 'pre' ? 'pre' : 'post'} onChange={e => up({ cardioAt: e.target.value as 'pre' | 'post' })}>
            <option value="pre">Pre-workout</option>
            <option value="post">Post-workout</option>
          </select>
          <span className="note">A row at the top of that half of the day. Ticking it logs the minutes in the target; with none in it, ticking opens the Log sheet.</span>
        </label>
      )}
      {!cardio && <label className="inline"><input type="checkbox" checked={!!it.bw} onChange={e => up({ bw: e.target.checked })} /> Bodyweight</label>}
      <label className="field">Note (shown on every {it.nm.trim() || 'this exercise'})<input maxLength={200} value={it.note} placeholder="Form cue, setup" onChange={e => up({ note: e.target.value, nt: true })} /></label>
      {/* The steps are the exercise's: another exercise picked here starts from its own (the key), and saving writes them onto it. */}
      {/* Rows already typed in this form are kept when the name starts matching an exercise (the key changes); an untouched block follows the exercise. */}
      <ProgressionBlock key={findExId(cfg, it.nm) || 'new'} id={`slot-prog-${k}`} open={it.progTouched} steps={it.progTouched ? it.prog : exInfo(cfg, findExId(cfg, it.nm) || '').prog} step={it.progTouched ? it.progAt : exInfo(cfg, findExId(cfg, it.nm) || '').progAt} onChange={(v: ProgressionValue) => up({ prog: v.prog, progAt: v.progAt, progErr: v.error, progTouched: it.progTouched || v.touched })} />
    </fieldset>
  );
}

// `target` ({key, day}) comes from the board's + Add to program; without it the sheet edits the Program tab's selection.
export default function SlotSheet({ idx, col, target, fromExp }: { idx: number | null; col?: number; target?: { key: string; day: number } | null; fromExp?: string }) {
  const cfg = useAppStore(s => s.cfg);
  const st = useAppStore.getState();
  const edDay = useAppStore(s => (target ? target.day : s.edDay));
  const [d, setD] = useState<SlotState>(() => {
    const exp = idx == null && fromExp ? st.experiments.find(x => x.id === fromExp) : null; // promoted from the Experiment list: its exercise, phase and note start the card
    const src: any = idx == null ? { id: null, sec: 'Regular', tier: 'Accessory', type: 'single', items: [exp ? { ...blankItem(), ex: exp.ex, ph: exp.ph, note: exp.note } : blankItem()], note: '' } : structuredClone(st.edProgram().days[edDay - 1].slots[idx]); // a new card or a clone of the one being edited
    // Weight stays a string while editing so "12." can be typed; saveSlot gets a number.
    return { ...src, type: src.type || 'single', day: edDay, days: [edDay], idx, target, note: src.note || '', tier: src.tier || '', items: src.items.map((it: any) => ({ ...blankItem(), ...it, nm: it.ex ? exInfo(cfg, it.ex).n : '', cardioAt: it.ex && exInfo(cfg, it.ex).cardioAt === 'pre' ? 'pre' : 'post', w: it.w ?? '', rx: it.rx || '', note: it.ex ? shownNote(cfg, it.ex, it.note) : '' })) }; // the note is the exercise's; an old per-card note shows until the exercise has one
  });
  const [err, setErr] = useState('');
  const manyDays = idx == null && col == null; // adding from the Program tab: tick every day it goes on

  const setType = (type: SlotType) => setD(x => { const want = type === 'single' ? 1 : 2; const items = x.items.slice(0, want); while (items.length < want) items.push({ ...blankItem(), w: '', nm: '' }); return { ...x, type, items }; });
  const setItem = (k: number, patch: Partial<ItemState>) => setD(x => ({ ...x, items: x.items.map((it, j) => (j === k ? { ...it, ...patch } : it)) }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const bad = d.items.find(it => it.progErr)?.progErr; if (bad) { setErr(bad); return; }
    const clean = { ...d, days: manyDays ? d.days : undefined, note: d.note.trim(), items: d.items.map(({ cat, nt: _nt, progErr: _pe, progTouched: _pt, ...it }) => ({ ...it, ...pickedChoice(cfg, it.nm, cat), w: it.w === '' || it.w == null ? null : Number(it.w), rx: it.rx.trim(), note: it.note.trim(), nu: (it.nu || '').trim(), ne: it.ne })) };
    const msg = st.saveSlot({ ...clean, ...(fromExp ? { fromExp } : {}) });
    if (msg) setErr(msg);
  };

  return (
    <Sheet as="form" noValidate onSubmit={submit}>
      <h2 className="cond">{d.idx == null ? 'Add exercise' : 'Edit exercise'} · {target ? progName(cfg, target.key) : st.edName()}</h2>
      <div className="fields">
        <label className="field">Type
          <select value={d.type} onChange={e => setType(e.target.value as SlotType)}>
            <option value="single">Single</option><option value="superset">Superset (A → B)</option><option value="either">Either / or</option>
          </select>
        </label>
        <label className="field">Section
          <select value={d.sec} onChange={e => setD((x) => ({ ...x, sec: e.target.value }))}>
            {[...new Set([...SECTIONS, d.sec])].map(x => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label className="field">Tier
          <select value={d.tier} onChange={e => setD((x) => ({ ...x, tier: e.target.value }))}>
            <option value="">None</option><option value="Primary">Primary</option><option value="Accessory">Accessory</option>
          </select>
        </label>
        {manyDays ? (
          <fieldset className="plain daypick">
            <legend>Days</legend>
            <div className="daychecks">
              {DAYS.map(x => (
                <label key={x} className="inline"><input type="checkbox" id={`slot-day-${x}`} checked={d.days.includes(x)}
                  onChange={e => setD(s => ({ ...s, days: e.target.checked ? [...s.days, x] : s.days.filter(y => y !== x) }))} /> Day {x}</label>
              ))}
            </div>
          </fieldset>
        ) : col == null ? (
          <label className="field">Day
            <select value={d.day} onChange={e => setD((x) => ({ ...x, day: Number(e.target.value) }))}>
              {DAYS.map(x => <option key={x} value={x}>Day {x}</option>)}
            </select>
          </label>
        ) : <p className="note">{col === d.day ? `Goes on Day ${col} every week.` : `Goes on Day ${d.day} of the program every week (shown as Day ${col} this week).`}</p>}
      </div>
      {d.items.map((it, k) => <ItemFields key={k} it={it} k={k} type={d.type} cfg={cfg} onChange={setItem} />)}
      <label className="field">Card note<input value={d.note} placeholder="e.g. Whichever is free" onChange={e => setD((x) => ({ ...x, note: e.target.value }))} /></label>
      {err && <p className="note err" role="alert">{err}</p>}
      <div className="actions">
        <button type="button" className="btn" onClick={st.closeModal}>Cancel</button>
        <button type="submit" className="btn primary">Save</button>
      </div>
    </Sheet>
  );
}
