import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-521', feature: 'Assistant button', title: 'The round assistant button sits bottom-right on every tab except Settings and opens the Assistant page', persona: 'assistant-tester', brief: 'ai-assistant-floating-button',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Board and look at the bottom-right corner.',
    'Open each other tab in the tab bar in turn (Daily, Progress, Program) and look at the same corner.',
    'Open Settings and look at the same corner.',
    'Go back to the Progress tab and press the round button.',
    'Look at the bottom-right corner of the Assistant page.',
  ],
  expected: [
    'Step 1: a round button with an icon and no text, at least 44 px across, named "Open the assistant", sits at the bottom-right (above the tab bar on a phone); it covers no tab and no other button.',
    'Step 2: the button is in the same place on every tab.',
    'Step 3: Settings shows no round button.',
    'Step 4: the address ends in #/assistant and the page has the heading "Assistant", the box labelled "Your question" and the "Try one of these:" buttons.',
    'Step 5: the Assistant page shows no round button.',
  ],
};

export default scenario;
