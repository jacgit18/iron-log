import { assistantOffered } from '../../lib/assistantButton.js';
import { KNOWN_KEY } from '../../lib/gate.js';
import { LS } from '../../lib/storage.js';
import { useAssistantChat } from '../../store/assistantChat.js';
import { useSuspended } from '../../sync/suspendedState.js';
import { useAppStore } from '../../store/useAppStore.js';

// The one way into the assistant, shared by the round button (AssistantButton.tsx) and "Describe what you want" in Create a program (NewProgramSheet.tsx).

/** Opens the chat over the current screen, asked from `tab`. Opening it over another sheet swaps the sheet, so there is still one history entry to go back over. */
export const openAssistant = (tab: string) => {
  useAssistantChat.getState().setFrom(tab);
  useAssistantChat.getState().setReturnFocus(true);
  useAppStore.getState().openModal({ type: 'assistant' });
};

/** Whether the assistant is offered to this session. */
export function useAssistantOn(): boolean {
  // A signed-in session has been seen and not signed out (lib/gate.ts). An expired one pauses sync for auth, and a suspended account is refused by the server: the chat could only fail then.
  const expired = useAppStore(s => s.sync?.state === 'paused' && s.sync.pausedBecause === 'auth');
  const suspended = useSuspended();
  return assistantOffered({ known: LS.get(KNOWN_KEY) === true, expired, suspended });
}
