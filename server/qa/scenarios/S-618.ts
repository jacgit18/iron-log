import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-618', feature: 'Meal add-on', title: 'Cancel changes nothing; Undo after Save puts the single row back exactly', persona: 'meal-planner', brief: 'meal-addon', edge: true,
  steps: [
    'Open Daily, Nutrition. In the Lunch heading row press "Add", press "Recipes", type "Baked salmon" in "Find a recipe", press "Log" next to it and press "Done". Note the row\'s kcal, protein and its amount between "Less" and "More".',
    'Tap the row, press "Add a food", type "Overnight" in "Search your foods", press "Add" next to "Overnight oats", then press "Cancel".',
    'Look at the row in Lunch.',
    'Tap the row, press "Add a food", add "Overnight oats" again and press "Save changes". Read the status line and press "Undo" in it.',
    'Look at the row in Lunch again.',
  ],
  expected: [
    'Step 3: the row is still "Baked salmon" with the same kcal and protein, no "· 2 foods", and "Less" and "More" are still there.',
    'Step 4: after Save the status line reads "Added Overnight oats to Baked salmon." with an "Undo" button.',
    'Step 5: the row is back to "Baked salmon" with exactly the kcal, protein and amount you noted, "Less" and "More" are back, and Lunch has the same number of rows as before.',
  ],
};

export default scenario;
