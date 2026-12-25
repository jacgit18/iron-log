import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-442', feature: 'AI assistant', title: 'Draft a program: if the library changes in another tab, Save is disabled and names the exercise', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Needs a draft card (scenario S-434). In a second browser tab open Program and remove one exercise that the draft uses from your exercise library, then come back to the first tab.',
    'Look at the card.'
  ],
  expected: [
    'Step 1: you are back on the card.',
    'Step 2: Save as a new program is disabled and the card says "<exercise> is no longer in your library. Ask me for a new draft."; Discard still works.'
  ],
};

export default scenario;
