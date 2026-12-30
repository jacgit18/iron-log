import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-181', feature: 'Goes with', title: 'After you log a food, what goes with it is one tap away', persona: 'meal-planner', brief: 'recipes-goes-with',
  steps: [
    'With Chili and Rice paired, open Chili, press Ate this, then read under the message.',
    'Press "+ Rice" and read the sheet that opens (Combine foods, with Chili and Rice). Press Done.',
    'Go back to Recipes, press Log on the Chili row, press Log it and read the sheet.',
  ],
  expected: [
    'A "Goes with it:" row offers + Rice. "+ Rice" opens Combine foods with Chili at the amount just logged and Rice at its usual amount; nothing is written until Log there (see S-600 and S-601).',
    'The Log sheet offers the same row after Log it. A recipe with no pairing offers nothing.',
  ],
};

export default scenario;
