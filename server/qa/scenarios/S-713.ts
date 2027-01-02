import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-713', feature: 'AI assistant', title: 'Wings are counted in wings, with a suggested amount from the protein target that can be changed', persona: 'new-user', brief: 'assistant-recipe-gaps',
  steps: [
    'Set a daily protein target in Nutrition (for example 125 g).',
    'Ask the assistant for 2 lb of bone-in chicken wings, counted by the wing.',
    'Read the lines under the numbers on the card, change the Usual amount to 10 and save.',
    'Open Daily, then Nutrition, press Add food, then Recipes, and press Log beside the saved recipe.',
  ],
  expected: [
    'The card says "Makes N wings" and the numbers are per wing.',
    'It says how much protein one wing has, about how many wings make a third of the target, and how much protein is left today; the box is filled with that number.',
    'The message after Log says 10 wings, not 10 portions.',
  ],
};

export default scenario;
