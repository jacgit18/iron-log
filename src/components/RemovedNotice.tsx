import { useEffect, useRef } from 'react';
import { useAppStore } from '../store/useAppStore.js';
import Notice, { UNDO_MS } from './Notice.jsx';

// The "Removed X" notice with Undo, for the list named `scope` (ADR 023). The pressed delete button is gone with its
// row (or its sheet), so focus goes to Undo the first time a removal shows, even when the list only appears because
// of it. The Undo belongs to this visit: when the list goes away (another tab), it is dropped.
let lastFocused = 0;

export default function RemovedNotice({ scope, expires = false }: { scope: string; expires?: boolean }) {
  const r = useAppStore(s => (s.removed && s.removed.scope === scope ? s.removed : null));
  const undoRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (r && r.id > lastFocused) { lastFocused = r.id; if (!r.quiet) undoRef.current?.focus(); } }, [r]);
  useEffect(() => () => { useAppStore.getState().dismissRemoved(scope); }, [scope]);
  if (!r) return null;
  const st = useAppStore.getState();
  return (
    <Notice kind="undo" className="removednote" expire={expires ? { ms: UNDO_MS, onExpire: () => st.dismissRemoved(scope), key: r.id } : undefined} actions={[{ label: 'Undo', onClick: st.undoRemoved, btnRef: undoRef }, { label: 'Dismiss', onClick: () => st.dismissRemoved(), ghost: true }]}>
      <b>{r.verb || 'Removed'}</b> {r.text}.
    </Notice>
  );
}
