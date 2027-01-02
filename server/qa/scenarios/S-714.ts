import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-714', feature: 'AI assistant', title: 'A line that could not be counted is named on the card', persona: 'new-user', brief: 'assistant-recipe-gaps', edge: true,
  steps: [
    'Ask the assistant for a recipe that includes a made-up ingredient, for example "a pinch of moon dust".',
    'Read the card once the numbers are worked out.',
  ],
  expected: [
    'The card says "n of m counted" and then "Not counted:" with that ingredient line.',
    'The recipe can still be saved.',
  ],
};

export default scenario;
