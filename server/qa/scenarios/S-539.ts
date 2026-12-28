import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-539', feature: 'Assistant dictation', title: 'Offline, the mic does nothing and says why', persona: 'assistant-tester', brief: 'ai-assistant-voice-dictation', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY), Chrome or Safari. Open the chat, then switch the browser to offline (DevTools Network, Offline).',
    'Look at the box "Your question", then press the mic button ("Dictate").',
  ],
  expected: [
    'Step 2: the box is disabled with the hint "The assistant needs a connection"; pressing the mic shows "Dictation is off while the chat can’t take a question." and nothing listens.',
  ],
};

export default scenario;
