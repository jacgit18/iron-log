import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-693', feature: 'AI assistant', title: 'Discard writes nothing; Save to Recipes adds one recipe with its lines, steps and numbers', persona: 'assistant-tester', brief: 'recipe-draft',
  steps: [
    'Open Recipes and note how many recipes you have.',
    'Open the assistant, send: A high-protein chicken and rice bowl for two, wait for the numbers, then tap Discard on the Recipe draft card.',
    'Open Recipes, then reload the page and look again.',
    'Back in the assistant send the same sentence again, wait for the numbers, note the category, the Serves or Makes line and the Usual amount box if the card has one, and tap Save to Recipes.',
    'Open Recipes and open the new recipe.',
  ],
  expected: [
    'Step 2: the card disappears and the assistant\'s reply text stays.',
    'Step 3: Recipes holds the same recipes as in step 1, before and after the reload.',
    'Step 4: the card says Saved to Recipes. You can change it there. and no longer offers Save to Recipes or Discard.',
    'Step 5: exactly one new recipe, in the category the card showed, with the draft\'s name, its ingredient lines, its steps, the servings (the piece name when the card showed one, and the Usual amount when it was not 1: an amount of 1 is not stored), and calories and protein per serving marked Estimated; it survives a reload.',
  ],
};

export default scenario;
