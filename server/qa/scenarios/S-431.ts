import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-431', feature: 'AI assistant', title: 'The Board and its day tabs have no Ask chip, and the Assistant is not a tab in the bar', persona: 'assistant-tester', brief: 'ai-assistant', edge: true,
  steps: [
    'Open the Board tab and look for a button "Ask the assistant".',
    'Press each day tab (D1 to D7) in turn and look again.',
    'Look at the tab bar (or the tabs across the top on a wide screen) for a tab called Assistant.',
  ],
  expected: [
    'Steps 1 and 2: no "Ask the assistant" button anywhere on the Board or on any of its day tabs, and nothing on them has moved.',
    'Step 3: the tabs are Board, Daily, Progress, Program and Settings (Plans only where it already shows); there is no Assistant tab.',
  ],
};

export default scenario;
