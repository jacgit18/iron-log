import type { Stretch } from '../../types.ts';
import type { AppState } from '../../store/types.ts';
import type { ReactNode } from 'react';
import WatchLink from '../WatchLink.jsx';
import StepMarker from './StepMarker.jsx';
import './StretchRow.css';

export function Link({ n, url, size = 'compact' }: { n: string; url?: string; size?: 'compact' | 'icon' }) {
  return url ? <WatchLink url={url} name={n} size={size} /> : null;
}

// A reference row: the name, its note, the step marker when it has steps, and the play link. Nothing to tick.
// Known gap: when Delete, or a Save that changes the Group, removes this row, the dialog closes with no opener to return focus to and focus falls to the body.
// `returnTo`: ids the form's Sheet tries, in order, when this button is gone after Delete or a move (the group header, then the section).
// `editable`: the name is a button that opens the Edit stretch form for this id (brief stretch-row-edit); the one-day extras leave it off and keep a plain name.
export function Row({ d, s, id, n, url, note, extra, removing, steps, editable, returnTo }: { d: number; s: AppState; id: string; n: string; url?: string; note?: string; extra?: ReactNode; removing?: boolean; steps?: Pick<Stretch, 'steps' | 'step'>; editable?: boolean; returnTo?: string }) {
  return (
    <div className={`ex strrow${removing ? ' removing' : ''}`}>
      {removing && <span className="rmtag">Will be removed · tap Remove again</span>}
      <div className="exname">
        {editable
          ? <button type="button" className="exh rmname stredit" aria-label={`Edit ${n}`} data-return-to={returnTo} onClick={() => s.openModal({ type: 'stretch', id })}>{n}</button>
          : <span className="exh rmname">{n}</span>}
        <Link n={n} url={url} size="icon" />
        {extra}
      </div>
      {note && <div className="note">{note}</div>}
      {steps?.steps && <StepMarker item={{ id, n, ...steps }} d={d} onMove={dir => s.moveStretchStep(id, dir)} />}
    </div>
  );
}
