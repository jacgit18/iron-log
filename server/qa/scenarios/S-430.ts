import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-430', feature: 'AI assistant', title: 'An account that is not an admin sees no assistant button, and the Assistant address lands on the Board', persona: 'new-user', brief: 'ai-assistant', edge: true,
  steps: [
    'Open the Program tab and look for the round assistant button at the bottom-right.',
    'Open the Progress tab and look for the same button.',
    'Replace the end of the address bar with #/assistant and press Enter.',
  ],
  expected: [
    'Steps 1 and 2: there is no round assistant button on either tab (a screen reader would call it "Open the assistant").',
    'Step 3: no Assistant page opens; the Board tab is selected.',
  ],
};

export default scenario;
