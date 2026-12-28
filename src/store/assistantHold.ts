import { create } from 'zustand';

/** Whether a finger is still down after holding the round assistant button (brief ai-assistant-voice-dictation, ADR 181). The button is not drawn once the chat opens, so the release is seen by a window
 *  listener the button set up, which clears this; the chat reads it to start listening on the hold and stop on the release. Nothing is stored beyond the finger being down. */
export const useAssistantHold = create<{ holding: boolean; set(holding: boolean): void }>(set => ({
  holding: false,
  set: holding => set({ holding }),
}));
