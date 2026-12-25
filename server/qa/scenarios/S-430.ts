import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-430', feature: 'AI assistant', title: 'An account that is not an admin sees no Ask chip, and the Assistant address lands on the Board', persona: 'new-user', brief: 'ai-assistant', edge: true,
  steps: [
    'Open the Program tab and look for a button "Ask the assistant".',
    'Open the Progress tab and look for the same button.',
    'Replace the end of the address bar with #/assistant and press Enter.',
  ],
  expected: [
    'Steps 1 and 2: there is no "Ask the assistant" button on either tab.',
    'Step 3: no Assistant page opens; the Board tab is selected.',
  ],
};

export default scenario;
