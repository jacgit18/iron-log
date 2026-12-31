import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-623', feature: 'Meal add-on', title: 'A row that is already a combined meal also has Add a food, and it opens with the search ready', persona: 'meal-planner', brief: 'meal-addon', edge: true,
  steps: [
    'Open Daily, Nutrition. In the Lunch heading row press "Add", press "Combine foods", add "Egg and spinach scramble" and "Overnight oats" from "Search your foods" and press "Log to Lunch".',
    'Tap the new row in Lunch and press "Add a food".',
    'Read the title and the list of foods, then add "Baked salmon" and press "Save changes".',
    'Tap the row, press "Edit" and read the list of foods.',
  ],
  expected: [
    'Step 2: the sheet is titled "Edit Egg and spinach scramble with Overnight oats" (not "Add to"), the "Search your foods" box has the cursor.',
    'Step 3: both foods are listed; after Save the status line reads "Added Baked salmon to Egg and spinach scramble with Overnight oats." and the row says "· 3 foods".',
    'Step 4: the "Foods in this meal" list shows all three foods.',
  ],
};

export default scenario;
