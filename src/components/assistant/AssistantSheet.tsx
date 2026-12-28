import { useAppStore } from '../../store/useAppStore.js';
import Sheet from '../Sheet.jsx';
import Assistant from './Assistant.js';
import './AssistantSheet.css';

// The assistant as a sheet over the current screen (brief ai-assistant-floating-button, PR 2, ADR 180): a bottom sheet about 85% high on a phone, a 380px panel at the right from 700px, both
// over a scrim, so the screen behind keeps its place. It is the `assistant` Modal type, so Back and Escape close it (backNav.ts, escapeOrAsk) like every other sheet, and it is its own lazy chunk.
export default function AssistantSheet() {
  const closeModal = useAppStore(s => s.closeModal);
  return (
    <Sheet className="asstsheet">
      <Assistant onClose={closeModal} />
    </Sheet>
  );
}
