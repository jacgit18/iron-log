import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-717', feature: 'AI assistant', title: 'A saved wing recipe is still counted in wings after it is edited', persona: 'new-user', brief: 'assistant-recipe-gaps',
  steps: [
    'Ask the assistant for a recipe for 2 lb of bone-in chicken wings, counted by the wing, and wait for the numbers. If the card does not say "Makes N wings", ask again and say to count it in wings.',
    'On the card, type 6 in Usual amount (wings) and tap Save to Recipes.',
    'Open Daily, then Foods, open the saved recipe under Recipes, press More actions, then Edit, and press Save recipe without changing anything.',
    'Open Daily, then Nutrition, stay on today, press Add food, then Recipes, and press Log beside the wing recipe.',
  ],
  expected: [
    'Step 4: the message reads "Logged (the recipe name), 6 wings.", not "6 portions".',
  ],
};

export default scenario;
