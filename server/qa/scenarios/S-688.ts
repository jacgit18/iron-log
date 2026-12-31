import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-688', feature: 'AI assistant', title: 'A meal that is already planned is skipped, and never replaced', persona: 'assistant-tester', brief: 'assistant-week-draft', edge: true,
  steps: [
    'Plan a lunch by hand on tomorrow.',
    'Ask the assistant to plan your lunches and dinners for the next three days.',
    'Read the Skipped lines, then tap Add to plan.',
  ],
  expected: [
    'Step 3: the card lists tomorrow\'s lunch under Skipped as already planned; after Add to plan the lunch you planned is the same food as before and the other meals were added.',
  ],
};

export default scenario;
