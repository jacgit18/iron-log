import { useEffect } from 'react';
import { useFeature } from '../../features.js';
import { markOpened } from '../../lib/assistantOpened.js';
import { ORIGIN_KEY } from '../../lib/assistantView.js';
import { showAssistantButton } from '../../lib/assistantButton.js';
import { useAppStore } from '../../store/useAppStore.js';
import Icon from '../Icon.jsx';
import { navigate } from '../useRoute.js';
import './AssistantButton.css';

/** The round assistant button (brief ai-assistant-floating-button, ADR 179): one entry point on every screen but Settings, admin-only, hidden while a sheet is open. It opens the Assistant page
 *  the way the old Ask chips did (a push adds the Back step; the tab is set too, since a tab-level address is only read from popstate and hashchange). While drawn it sets body.asst, which
 *  moves the Rest timer pill and the New program pill 52px left (TimerBar.css), the way body.timing is set. */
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
  if (!shown) return null;
  return (
    <button type="button" className="asstbtn" aria-label="Open the assistant" onClick={() => {
      markOpened();
      try { sessionStorage.setItem(ORIGIN_KEY, useAppStore.getState().tab); } catch { /* private mode: Back falls to the Board */ }
      navigate('assistant', 'push');
      useAppStore.getState().setTab('assistant');
    }}><Icon name="spark" /></button>
  );
}
