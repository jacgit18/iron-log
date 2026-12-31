import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-694', feature: 'AI assistant', title: 'After the fifth fill of the day a recipe draft shows the limit wording and still saves', persona: 'assistant-tester', brief: 'recipe-draft', edge: true,
  steps: [
    'On a day when this account has used none of its 5 Fill nutrition runs, ask the assistant for a recipe five times (for example: A tomato lentil soup for four), waiting for the numbers each time.',
    'Ask for a sixth recipe: A chicken and rice bowl for two.',
    'On the sixth Recipe draft card, tap Save to Recipes.',
  ],
  expected: [
    'Step 1: each of the five cards shows its numbers.',
    'Step 2: the sixth card shows no numbers and the line Fill nutrition has reached its daily limit. Try again in about N hours. You can still save it. (or about N minutes).',
    'Step 3: the card says Saved to Recipes, without numbers. You can change it there. and Recipes holds that recipe with no calories or protein.',
  ],
};

export default scenario;
