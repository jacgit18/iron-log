import type { StretchPhase } from '../../types.ts';
import { groupCount } from '../../lib/groupFold.js';
import Icon from '../Icon.jsx';
import './SectionBar.css';

// A phone's Pre-workout or Post-workout section as one 44 px bar (brief stretch-phone-sections): a chevron, the section name and its stretch count open or close the body, a + at the right adds a stretch in that phase.
// An empty section is a thin row ("Pre-workout · none today") with the same + and nothing to open. The bar's name carries the heading id the section group points at; the + keeps the id the end-of-section Add button had.
export default function SectionBar({ d, phase, head, dayName, count, open, onToggle, onAdd }: { d: number; phase: StretchPhase; head: string; dayName: string; count: number; open: boolean; onToggle: () => void; onAdd: () => void }) {
  const n = groupCount(count);
  const add = <button type="button" className="secbar-add" id={`sday-add-${phase}-${d}`} aria-label={`Add stretch, ${head}, ${dayName}`} onClick={onAdd}><Icon name="plus" /></button>;
  if (!count) {
    return (
      <div className="secbar secbar-empty" data-open="false">
        <span className="secbar-name" id={`sphaseh-${phase}-${d}`}>{head} · none today</span>
        {add}
      </div>
    );
  }
  return (
    <div className="secbar" data-open={open}>
      <button type="button" className="secbar-toggle" id={`sphase-btn-${phase}-${d}`} aria-expanded={open} aria-controls={`sphase-${phase}-${d}`} onClick={onToggle}>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
        <span className="secbar-name" id={`sphaseh-${phase}-${d}`}>{head}</span>
        <span className="secbar-count">{n.count}<span className="vh">{n.word}</span></span>
      </button>
      {add}
    </div>
  );
}
