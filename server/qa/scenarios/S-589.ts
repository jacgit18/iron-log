import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-589', feature: 'Meal composer', title: 'A food deleted after logging stays on the combined row as "food removed" and keeps its numbers', persona: 'meal-planner', brief: 'meal-composer', edge: true,
  steps: [
    'Open Daily, Nutrition. In the Lunch heading row press "Add", press "Combine foods", add "Black bean rice" and "Chicken and rice bowl" (use "Search your foods"), then read the total. Press "Log to Lunch". Note the row\'s kcal and protein.',
    'Open Recipes, open "Black bean rice", press "More actions", then "Delete" and "Tap again to delete".',
    'Go back to Daily, Nutrition and look at the combined row in Lunch.',
    'Tap the row, read the list of foods, then press "Edit".',
    'Read the line for Black bean rice, then press "Cancel".',
  ],
  expected: [
    'Step 1: the total shows "Protein … g · Carbs … g" with no Fat figure, because Black bean rice has no fat figure; the row is logged with the total you saw.',
    'Step 3: the row is unchanged: same name, kcal, protein and "· 2 foods".',
    'Step 4: the list of foods still shows Black bean rice with its amount and kcal; Edit opens Combine foods titled with the row\'s name.',
    'Step 5: the Black bean rice line carries a small "food removed" tag, still shows its kcal, and the total equals the row\'s numbers; Cancel closes with nothing changed.',
  ],
};

export default scenario;
