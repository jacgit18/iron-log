import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-620', feature: 'Meal add-on', title: 'A food deleted after logging stays as "food removed" on the first line when you add another food', persona: 'meal-planner', brief: 'meal-addon', edge: true,
  steps: [
    'Open Daily, Nutrition. In the Lunch heading row press "Add", press "Recipes", type "Baked salmon" in "Find a recipe", press "Log" next to it and press "Done". Note the row\'s kcal and protein.',
    'Open Recipes, open "Baked salmon", press "More actions", then "Delete" and "Tap again to delete".',
    'Go back to Daily, Nutrition, tap the row "Baked salmon" in Lunch and press "Add a food".',
    'Read the first line, then add "Overnight oats" from "Search your foods" and press "Save changes".',
  ],
  expected: [
    'Step 3: the sheet is titled "Add to Baked salmon"; the first line is Baked salmon with a small "food removed" tag and the kcal you noted; the total equals the row\'s numbers.',
    'Step 4: the status line reads "Added Overnight oats to Baked salmon."; the row is "Baked salmon with Overnight oats", "· 2 foods", and its kcal is the old row\'s kcal plus Overnight oats.',
  ],
};

export default scenario;
