import { DAY_NAMES } from '../../shared/dates.js';

// The Skip box in the day header: the same place and look as Rest on the Workout board. Ticked = the day is skipped (it counts for or against nothing).
export default function SkipBox({ d, skipped, onSkip }: { d: number; skipped: boolean; onSkip: () => void }) {
  return (
    <label className="restchk">
      <span className="cond" aria-hidden="true">{skipped ? 'Skipped' : 'Skip'}</span>
      <input type="checkbox" className="chk" id={`sskip-${d}`} checked={skipped} aria-label={`Skip ${DAY_NAMES[d]}`} onChange={onSkip} />
    </label>
  );
}
