import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-716', feature: 'AI assistant', title: 'A sauce is not given a suggested usual amount, and no target gives no suggestion', persona: 'new-user', brief: 'assistant-recipe-gaps', edge: true,
  steps: [
    'Ask the assistant for a glaze or sauce recipe.',
    'Remove your protein target, then ask for a chicken recipe.',
  ],
  expected: [
    'The sauce card goes under Sauces when saved and shows no "About a third" line.',
    'The chicken card shows no suggestion that uses a target; it can still be saved.',
  ],
};

export default scenario;
