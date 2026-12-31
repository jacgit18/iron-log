import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-689', feature: 'AI assistant', title: 'A day that filled up since the draft refuses the whole draft', persona: 'assistant-tester', brief: 'assistant-week-draft', edge: true,
  steps: [
    'Ask the assistant to plan your dinners for the next three days, but do not tap Add to plan.',
    'Without closing the chat, plan foods by hand until one of those days holds 8 planned things.',
    'Tap Add to plan on the card.',
  ],
  expected: [
    'Step 3: the card shows an error that names the day and says nothing was added; no dinner from the draft is in the plan on any day.',
  ],
};

export default scenario;
