import type { CardioFields } from '../../lib/cardioForm.js';
import { selectOnFocus } from '../../lib/setCells.js';
import { MAX_CARDIO_MIN } from '../../lib/cardio.js';
import { zoneHint } from '../../lib/cardioZones.js';
import { VERDICT_TEXT } from '../../shared/hrZones.js';
import { LIMITS } from '../../shared/validate.js';
import './CardioBody.css';

const STEP_MIN = 5; // the time buttons move in five-minute steps
const nudge = (v: string, by: number): string => { const n = Number(v.replace(',', '.')); const base = Number.isFinite(n) && v.trim() !== '' ? n : 0; return String(Math.min(MAX_CARDIO_MIN, Math.max(1, Math.round(base + by)))); };

// The Cardio body of the Log sheet and the edit form (brief cardio-logging): it replaces the weight and reps rows with the time (a stepper), the effort and the optional distance and heart rates.
// The text stays text while typing; lib/cardioForm.ts checks it on save.
export default function CardioBody({ value, onChange, firstRef, zone }: { value: CardioFields; onChange: (patch: Partial<CardioFields>) => void; firstRef?: React.Ref<HTMLInputElement>; zone?: { zone: number; max: number | null } | null }) {
  const hint = zone ? zoneHint(zone.zone, zone.max, value.hr) : null; // brief cardio-zones: the target zone's band, then the verdict once an average is typed
  return (
    <div className="cardiobody">
      <div className="cb-time">
        <button type="button" className="btn cb-step" aria-label={`${STEP_MIN} minutes less`} onClick={() => onChange({ min: nudge(value.min, -STEP_MIN) })}>−</button>
        <label className="field cb-timefield">Time (minutes)
          <input ref={firstRef} id="cardio-min" type="number" inputMode="decimal" step="any" min="1" max={MAX_CARDIO_MIN} value={value.min} placeholder="30" onFocus={selectOnFocus} onChange={e => onChange({ min: e.target.value })} />
        </label>
        <button type="button" className="btn cb-step" aria-label={`${STEP_MIN} minutes more`} onClick={() => onChange({ min: nudge(value.min, STEP_MIN) })}>+</button>
      </div>
      <div className="fields">
        <label className="field">Effort (1 to 10)
          <input id="cardio-eff" type="number" inputMode="numeric" step="1" min={LIMITS.effort.min} max={LIMITS.effort.max} value={value.eff} placeholder="optional" onFocus={selectOnFocus} onChange={e => onChange({ eff: e.target.value })} />
        </label>
        <label className="field">Distance (km)
          <input id="cardio-dist" type="number" inputMode="decimal" step="any" min="0" max={LIMITS.dist.max} value={value.dist} placeholder="optional" onFocus={selectOnFocus} onChange={e => onChange({ dist: e.target.value })} />
        </label>
      </div>
      <div className="fields">
        <label className="field">Average heart rate (bpm)
          <input id="cardio-hr" type="number" inputMode="numeric" step="1" min={LIMITS.heartRate.min} max={LIMITS.heartRate.max} value={value.hr} placeholder="optional" onFocus={selectOnFocus} onChange={e => onChange({ hr: e.target.value })} />
        </label>
        <label className="field">Max heart rate (bpm)
          <input id="cardio-hrmax" type="number" inputMode="numeric" step="1" min={LIMITS.heartRate.min} max={LIMITS.heartRate.max} value={value.hrMax} placeholder="optional" onFocus={selectOnFocus} onChange={e => onChange({ hrMax: e.target.value })} />
        </label>
      </div>
      {hint && <p className="note cb-zone" id="cardio-zone">{hint.line}{hint.verdict && <> · <b className={`zchip zchip-${hint.verdict}`}>{VERDICT_TEXT[hint.verdict]}</b> (from the average heart rate)</>}</p>}
    </div>
  );
}
