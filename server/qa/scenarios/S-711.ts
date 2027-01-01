import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-711', feature: 'AI assistant', title: 'Wings and a glaze arrive as two recipe cards, each saved on its own', persona: 'new-user', brief: 'assistant-recipe-gaps',
  steps: [
    'On the Progress tab press the round assistant button, tick the box about Anthropic and ask: "Honey Sriracha chicken wings, 2 lb bone-in, and a separate glaze recipe under sauces".',
    'On the first card tap Save to Recipes, on the second tap Discard.',
    'Open Nutrition, then Manage, and look at Recipes.',
  ],
  expected: [
    'Two cards appear in one answer, one for the wings and one for the glaze, each working out its own numbers.',
    'The first card says it was saved; the second card goes away and the text of the answer stays.',
    'The wings are in Recipes under Protein. No glaze recipe is there.',
  ],
};

export default scenario;
