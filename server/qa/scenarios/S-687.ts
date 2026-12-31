import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-687', feature: 'AI assistant', title: 'Undo after Add to plan removes exactly what was added', persona: 'assistant-tester', brief: 'assistant-week-draft',
  steps: [
    'Plan one lunch by hand on a day inside the next week.',
    'Ask the assistant to plan your dinners for the week and tap Add to plan.',
    'Plan one more food by hand on a later day.',
    'Tap Undo on the card.',
  ],
  expected: [
    'Step 2: the dinners appear in the plan; the hand-planned lunch is untouched.',
    'Step 4: only the dinners the card added are gone; both foods you planned by hand are still there.',
  ],
};

export default scenario;
