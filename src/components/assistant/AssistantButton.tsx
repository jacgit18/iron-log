import { useEffect } from 'react';
import { useFeature } from '../../features.js';
import { showAssistantButton } from '../../lib/assistantButton.js';
import { useAssistantChat } from '../../store/assistantChat.js';
import { useAppStore } from '../../store/useAppStore.js';
import Icon from '../Icon.jsx';
import './AssistantButton.css';

/** The round assistant button (brief ai-assistant-floating-button, ADR 179, 180): one entry point on every screen but Settings, admin-only, hidden while a sheet is open. It opens the chat as a sheet or
 *  side panel over the screen (the `assistant` Modal type), so the screen behind keeps its place and its address. While drawn it sets body.asst, which moves the Rest timer pill and the New program
 *  pill 52px left (TimerBar.css), the way body.timing is set; a sheet hides only the button. The button is not drawn while the sheet is up, so it takes focus back the moment it is drawn again. */
export default function AssistantButton() {
  const on = useFeature('assistant');
  const tab = useAppStore(s => s.tab);
  const sheetOpen = useAppStore(s => s.modal !== null);
  const shown = showAssistantButton({ on, tab, sheetOpen });
  const placed = showAssistantButton({ on, tab, sheetOpen: false }); // body.asst follows this, not `shown`: the pills keep their place while a sheet hides only the button
  useEffect(() => {
    document.body.classList.toggle('asst', placed);
    return () => document.body.classList.remove('asst');
  }, [placed]);
  useEffect(() => {
    if (!shown || !useAssistantChat.getState().returnFocus) return;
    useAssistantChat.getState().setReturnFocus(false);
    document.getElementById('asstbtn')?.focus({ preventScroll: true });
  }, [shown]);
  if (!shown) return null;
  return (
    <button type="button" id="asstbtn" className="asstbtn" aria-label="Open the assistant" onClick={() => {
      useAssistantChat.getState().setFrom(tab);
      useAssistantChat.getState().setReturnFocus(true);
      useAppStore.getState().openModal({ type: 'assistant' });
    }}><Icon name="spark" /></button>
  );
}
