import { useFeature } from '../../features.js';
import { markOpened } from '../../lib/assistantOpened.js';
import { useAppStore } from '../../store/useAppStore.js';
import Icon from '../Icon.jsx';
import { navigate } from '../useRoute.js';
import { ORIGIN_KEY } from '../../lib/assistantView.js';
import './Assistant.css';

/** The Ask chip (a push adds the Back step; the tab is set too, since a tab-level address is only read from popstate and hashchange) on Program and Progress (brief ai-assistant): opens the Assistant page. Admin-only: nothing is drawn for anyone else. Never on the Board or the day tabs. */
export default function AskChip() {
  const on = useFeature('assistant');
  if (!on) return null;
  return <div className="askchip"><button type="button" className="btn sm" onClick={() => { markOpened(); try { sessionStorage.setItem(ORIGIN_KEY, useAppStore.getState().tab); } catch { /* private mode: Back falls to the Board */ } navigate('assistant', 'push'); useAppStore.getState().setTab('assistant'); }}><Icon name="spark" /> Ask the assistant</button></div>;
}
