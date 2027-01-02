import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-716', feature: 'AI assistant', title: 'A sauce is not given a suggested usual amount, and no target gives no suggestion', persona: 'new-user', brief: 'assistant-recipe-gaps', edge: true,
  steps: [
    'Open Daily, then Nutrition, then Manage, press Set target, type 125 in Protein (g) and press Save target.',
    'Ask the assistant for a glaze or sauce recipe and tap Save to Recipes.',
    'In Manage press Edit target, empty Protein (g), press Save target, then ask the assistant for a chicken recipe.',
  ],
  expected: [
    'The sauce card shows no "About a third" line and is saved under Sauces.',
    'The chicken card shows no "About a third" line; it can still be saved.',
  ],
};

export default scenario;
