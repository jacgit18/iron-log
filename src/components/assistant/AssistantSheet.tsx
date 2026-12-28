import { useEffect } from 'react';
import { keyboardInset } from '../../lib/sheetKeyboard.js';
import { useAppStore } from '../../store/useAppStore.js';
import Sheet from '../Sheet.jsx';
import Assistant from './Assistant.js';
import './AssistantSheet.css';

// The assistant as a sheet over the current screen (brief ai-assistant-floating-button, PR 2, ADR 180): a bottom sheet about 85% high on a phone, a 380px panel at the right from 700px, both
// over a scrim, so the screen behind keeps its place. It is the `assistant` Modal type, so Back and Escape close it (backNav.ts, escapeOrAsk) like every other sheet, and it is its own lazy chunk.
// The on-screen keyboard: iOS Safari keeps the layout viewport (and dvh) as it is, so the sheet reads the visual viewport and lifts itself by the keyboard's height (`--asst-kb`, a run-time value,
// used by the phone rules in AssistantSheet.css). Not run on a real phone.
export default function AssistantSheet() {
  const closeModal = useAppStore(s => s.closeModal);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const sync = () => root.style.setProperty('--asst-kb', `${keyboardInset(window.innerHeight, vv.height, vv.offsetTop, vv.scale)}px`);
    sync();
    vv.addEventListener('resize', sync); vv.addEventListener('scroll', sync);
    return () => { vv.removeEventListener('resize', sync); vv.removeEventListener('scroll', sync); root.style.removeProperty('--asst-kb'); };
  }, []);
  return (
    <Sheet className="asstsheet">
      <Assistant onClose={closeModal} />
    </Sheet>
  );
}
