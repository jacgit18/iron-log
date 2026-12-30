import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-595', feature: 'Meal composer', title: 'A saved meal logged from Recipes keeps its foods: no Less or More, Edit reopens Combine foods, saving a change rewrites the totals', persona: 'meal-planner', brief: 'saved-meal-parts',
  steps: [
    'Open Daily, Nutrition. In the Dinner heading row press "Add", press "Combine foods", add "Baked salmon" and "Egg and spinach scramble" (use "Search your foods"). Note the total, then press "Save as a meal".',
    'Open Recipes, find the meal "Baked salmon with Egg and spinach scramble" (under Meals), open it and press "Log".',
    'Read the status line, then open Daily, Nutrition and look at the new row in today\'s eaten rows.',
    'Look for "Less" and "More" buttons on that row.',
    'Press the row, then press "Edit".',
    'Read the sheet title and the food lines. Press "Remove" on one food, then press "Save changes".',
    'Read the row again.',
  ],
  expected: [
    'Step 2: the status line starts "Logged Baked salmon with Egg and spinach scramble".',
    'Step 3: the row shows the same kcal and protein as the total you noted in step 1 and "2 foods" after its numbers.',
    'Step 4: the row has no "Less" or "More" buttons.',
    'Step 5: the sheet is titled "Edit Baked salmon with Egg and spinach scramble" and is the Combine foods sheet: both foods are lines, each with the amount you set in step 1.',
    'Step 7: the row now shows only the kcal and protein of the food left and "1 food" (or no foods count), and still has no Less or More.',
  ],
};

export default scenario;
