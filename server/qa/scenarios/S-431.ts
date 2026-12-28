import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-431', feature: 'AI assistant', title: 'The Board has the round assistant button beside the Rest timer pill on every day tab, and the Assistant is not a tab in the bar', persona: 'assistant-tester', brief: 'ai-assistant', edge: true,
  steps: [
    'Open the Board tab and look at the bottom-right corner.',
    'Press each day tab (D1 to D7) in turn and look at the bottom-right corner again.',
    'Look at the tab bar (or the tabs across the top on a wide screen) for a tab called Assistant.',
  ],
  expected: [
    'Steps 1 and 2: the Rest timer button and, just to its right, the round assistant button, on every day tab; nothing else on the Board has moved (the Rest timer button is 52 px further left than before the assistant button existed).',
    'Step 3: the tabs are Board, Daily, Progress, Program and Settings (Plans only where it already shows); there is no Assistant tab.',
  ],
};

export default scenario;
