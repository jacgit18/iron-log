import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-695', feature: 'AI assistant', title: 'Offline, a recipe draft without numbers says so and still saves', persona: 'assistant-tester', brief: 'recipe-draft', edge: true,
  steps: [
    'Ask the assistant for a recipe (for example: A chicken and rice bowl for two) and wait for the Recipe draft card.',
    'Reload the page and open the assistant again so the conversation comes back.',
    'Turn the phone or browser offline (airplane mode) and tap Work out the numbers on the card.',
    'Tap Save to Recipes, then open Recipes.',
  ],
  expected: [
    'Step 2: the card is back with the line The numbers are not worked out yet. and a Work out the numbers button.',
    'Step 3: the card says You are offline. You can still type the numbers. You can still save it.',
    'Step 4: the card says Saved to Recipes, without numbers. You can change it there. and Recipes holds one new recipe with its lines and steps and no calories.',
  ],
};

export default scenario;
