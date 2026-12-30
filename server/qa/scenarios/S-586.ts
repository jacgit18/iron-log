import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-586', feature: 'Meal composer', title: 'Edit on a combined row reopens Combine foods with its foods, and saving rewrites the totals', persona: 'meal-planner', brief: 'meal-composer',
  steps: [
    'Open Daily, Nutrition. In the Lunch heading row press "Add", press "Combine foods", add "Egg and spinach scramble" and "Chicken and rice bowl" (use "Search your foods"), then press "Log to Lunch". Note the row\'s kcal and protein.',
    'Tap the new row under "Eaten in Lunch". Read the sheet.',
    'Press "Edit".',
    'In the "Name" box type "Scramble only". Press "Remove Chicken and rice bowl". Read the total.',
    'Press "Save changes".',
    'Read the status line and the row in Lunch. Look for "Less" and "More" on it.',
    'Tap the row again, read the list of foods, then press "Edit" and "Cancel".',
  ],
  expected: [
    'Step 2: the sheet is titled with the row\'s name, shows its kcal and protein, and a list of its foods with each one\'s amount and kcal ("Egg and spinach scramble · … · … kcal").',
    'Step 3: Combine foods opens titled "Edit Egg and spinach scramble with Chicken and rice bowl" with both foods on their lines at the amounts you logged, and "Save changes" and "Cancel" in place of "Log to Lunch" and "Done". (The plain Edit form with calories and protein boxes does not open.)',
    'Step 4: one line is left and the total is that food\'s kcal and protein alone.',
    'Step 5: the sheet closes and the status line reads "Saved Scramble only.".',
    'Step 6: the row is now "Scramble only" with the new kcal and protein and "· 1 food"; it still has no "Less" or "More" buttons.',
    'Step 7: the list shows only Egg and spinach scramble; Cancel closes the sheet with nothing changed.',
  ],
};

export default scenario;
