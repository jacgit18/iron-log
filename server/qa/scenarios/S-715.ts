import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-715', feature: 'AI assistant', title: 'Bone-in wings are counted as the meat only', persona: 'new-user', brief: 'assistant-recipe-gaps', edge: true,
  steps: [
    'In Recipes, add a recipe with the one ingredient "2 lb chicken wings", servings 1, and press Fill nutrition.',
    'Change the line to "2 lb boneless chicken wings" and press Fill again (Fill nutrition if you did not save the first).',
  ],
  expected: [
    'The bone-in line counts about 560 g of wing meat and skin, clearly fewer calories than two pounds of meat, and shows that the weight was converted.',
    'The boneless line counts the full 907 g.',
  ],
};

export default scenario;
