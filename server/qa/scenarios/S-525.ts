import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-525', feature: 'Assistant button', title: 'An account that is not an admin sees no assistant button', persona: 'paid-monthly', brief: 'ai-assistant-floating-button', edge: true,
  steps: [
    'Open the Board and look at the bottom-right corner.',
    'Open the Program tab (on a phone or a window narrower than 700 px) and the Progress tab and look at the same corner.',
  ],
  expected: [
    'Step 1: no round assistant button; the "Rest timer" pill sits at the right edge where it always did.',
    'Step 2: no round button and no "Ask the assistant" button; on Program the "+ New program" pill is at the right edge, not shifted left.',
  ],
};

export default scenario;
