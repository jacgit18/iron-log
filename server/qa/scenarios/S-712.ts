import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-712', feature: 'AI assistant', title: 'A saved seasoning named in the question is looked up and linked to its line', persona: 'new-user', brief: 'assistant-recipe-gaps',
  steps: [
    'In Recipes, save a recipe of your own named "Green marinade seasoning" in Seasonings.',
    'Ask the assistant for chicken wings seasoned with salt, black pepper and your green marinade seasoning.',
    'Tap Save to Recipes and open the saved recipe.',
  ],
  expected: [
    'The saved food is listed under the saved seasonings by name.',
    'The line on the card ends with "your saved Green marinade seasoning"; the assistant does not say it cannot see saved foods.',
    'That ingredient line shows Green marinade seasoning as a link that opens it.',
  ],
};

export default scenario;
