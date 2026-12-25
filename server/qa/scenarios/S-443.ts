import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-443', feature: 'AI assistant', title: 'Draft a program: Save still works offline', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Needs a draft card (scenario S-434). Switch the device or browser to offline (airplane mode).',
    'Look at the "Draft a program" button and the question box, then press "Save as a new program".'
  ],
  expected: [
    'Step 1: you are offline.',
    'Step 2: the "Draft a program" button and the question box are disabled; Save works and says "Saved as ...". The program syncs when you are back online.'
  ],
};

export default scenario;
