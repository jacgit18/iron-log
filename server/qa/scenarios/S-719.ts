import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-719', feature: 'AI assistant', title: 'A saved food deleted before Save leaves its recipe line as plain text', persona: 'new-user', brief: 'assistant-recipe-gaps', edge: true,
  steps: [
    'Open Daily, then Foods, and save a recipe of your own named "Green marinade seasoning" in Seasonings, with one ingredient and no steps.',
    'Ask the assistant for chicken wings seasoned with salt, black pepper and your green marinade seasoning, and wait for the card. If no line ends "your saved Green marinade seasoning", ask again and name the saved food.',
    'Close the assistant. In Foods, under Meals, open Green marinade seasoning, press More actions, then Delete, then Tap again to delete.',
    'Open the assistant again without reloading the page and tap Save to Recipes.',
    'In Foods, open the saved wing recipe.',
  ],
  expected: [
    'Step 4: the line on the card no longer says "your saved Green marinade seasoning", and the recipe saves.',
    'Step 5: the seasoning line is still listed, as plain text with no link.',
  ],
};

export default scenario;
