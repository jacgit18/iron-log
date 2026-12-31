import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-617', feature: 'Meal add-on', title: 'Add a food to a single logged row: it becomes one meal with two parts in the same place, and Edit reopens both', persona: 'meal-planner', brief: 'meal-addon',
  steps: [
    'Open Daily, Nutrition. In the Lunch heading row press "Add", press "Recipes", type "Overnight oats" in "Find a recipe" and press "Log" next to it. Press "Done".',
    'In Lunch, tap the row "Overnight oats" and read the buttons at the bottom of the sheet.',
    'Press "Add a food". Read the title, the line under it, the total, and where the cursor is.',
    'In "Search your foods" type "Chicken" and press "Add" next to "Chicken and rice bowl". Read the "Name" box and the total.',
    'Press "Save changes". Read the status line, then look at the row in Lunch and at how many rows Lunch has.',
    'Tap the row again and press "Edit". Read the title and the list of foods, then press "Cancel".',
  ],
  expected: [
    'Step 2: the sheet has "Add a food" beside "Edit", with "Copy to…", "Move to…", "Delete" and "Done".',
    'Step 3: the sheet is titled "Add to Overnight oats", with "Edit ·" and today\'s day under it; the total shows the calories and protein the row had, unchanged; the "Search your foods" box has the cursor. Nothing has been written to the row yet.',
    'Step 4: the "Name" box reads "Overnight oats with Chicken and rice bowl"; the total is the kcal of both lines added together.',
    'Step 5: the status line reads "Added Chicken and rice bowl to Overnight oats."; the row is now named "Overnight oats with Chicken and rice bowl", sits in the same place in Lunch with the same count of rows (no second row), shows the summed kcal and protein and "· 2 foods", and has no "Less" or "More" buttons.',
    'Step 6: the sheet is titled "Edit Overnight oats with Chicken and rice bowl" and the "Foods in this meal" list shows both foods; Cancel closes with nothing changed.',
  ],
};

export default scenario;
