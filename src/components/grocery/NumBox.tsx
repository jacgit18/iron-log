import { useState } from 'react';
import { savesBox } from '../../lib/boxCommit.js';

// A count or price box that keeps what is typed and saves when you leave it (or press Enter), so a half-typed "3." is not rewritten under you.
export function NumBox({ label, value, onCommit, className, error, disabled, confirm }: { label: string; value: string; onCommit: (text: string) => boolean; className: string; error?: string; disabled?: boolean; /** The value is an estimate: committing it unchanged saves it too. */ confirm?: boolean }) {
  const [text, setText] = useState(value); const [seen, setSeen] = useState(value); const [bad, setBad] = useState(false); const [typed, setTyped] = useState(false);
  if (value !== seen) { setSeen(value); setText(value); setBad(false); setTyped(false); } // the saved value changed from elsewhere
  const commit = (enter = false) => { setTyped(false); if (!savesBox(text, value, { confirm, typed, enter })) return setBad(false); setBad(!onCommit(text)); };
  return (
    <>
      <input type="text" inputMode="decimal" className={`gnum ${className}`} aria-label={label} aria-invalid={bad || undefined} disabled={disabled} value={text}
        onChange={e => { setText(e.target.value); setTyped(true); }} onBlur={() => commit()} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(true); } }} />
      {bad && error && <span className="note gerr" role="alert">{error}</span>}
    </>
  );
}
