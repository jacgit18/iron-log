import { useEffect, useRef } from 'react';
import type { StretchPhase } from '../../types.ts';
import { groupCount } from '../../lib/groupFold.js';
import { flag, useAppStore } from '../../store/useAppStore.js';
import Icon from '../Icon.jsx';
import './SectionBar.css';

// A phone's Pre-workout or Post-workout section as one 44 px bar (brief stretch-phone-sections): a chevron, the section name and its stretch count open or close the body, a + at the right adds a stretch in that phase.
// An empty section is a thin row ("Pre-workout · none today") with the same + and nothing to open. The bar's name carries the heading id the section group points at; the + keeps the id the end-of-section Add button had.
export default function SectionBar({ d, phase, head, dayName, count, cardio = 0, open, onToggle, onAdd }: { d: number; phase: StretchPhase; head: string; dayName: string; count: number; /** Cardio rows in this section: it stays open, so the bar offers no fold. */ cardio?: number; open: boolean; onToggle: () => void; onAdd: () => void }) {
  const seen = useRef({ d, phase, count });
  // A stretch added to this section (the count grew on the same day) while the section is shut says where it went ("Added to Pre-workout", brief edge cases); the section stays shut, an explicit choice wins and nothing is opened for the person.
  useEffect(() => {
    const was = seen.current;
    seen.current = { d, phase, count };
    if (was.d === d && was.phase === phase && count > was.count && !open && useAppStore.getState().saveFlag === 'Stretch saved') flag(`Added to ${head}`); // only a save from the form: the list swapping from the placeholder to the saved or synced one at start-up grows the count too, and must stay silent
  }, [d, phase, count, open, head]);
  const n = groupCount(count);
  const add = <button type="button" className="secbar-add" id={`sday-add-${phase}-${d}`} aria-label={`Add stretch, ${head}, ${dayName}`} onClick={onAdd}><Icon name="plus" /></button>;
  if (cardio > 0) { // a section holding a cardio row is always open (brief cardio-logging): a plain heading, no fold, the + stays
    return (
      <div className="secbar" data-open="true">
        <span className="secbar-toggle secbar-static" id={`sphase-btn-${phase}-${d}`}>
          <span className="secbar-name" id={`sphaseh-${phase}-${d}`}>{head}</span>
          {count > 0 && <span className="secbar-count">{n.count}<span className="vh">{n.word}</span></span>}
        </span>
        {add}
      </div>
    );
  }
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
      <button type="button" className="secbar-toggle" id={`sphase-btn-${phase}-${d}`} aria-expanded={open} aria-controls={open ? `sphase-${phase}-${d}` : undefined} onClick={onToggle}>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
        <span className="secbar-name" id={`sphaseh-${phase}-${d}`}>{head}</span>
        <span className="secbar-count">{n.count}<span className="vh">{n.word}</span></span>
      </button>
      {add}
    </div>
  );
}
